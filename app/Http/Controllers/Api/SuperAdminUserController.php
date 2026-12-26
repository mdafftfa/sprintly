<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\SuperAdmin\CreateUserRequest;
use App\Http\Requests\SuperAdmin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Mail\EmailVerificationMail;
use App\Models\Role;
use App\Models\User;
use App\Services\GiteaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class SuperAdminUserController extends Controller
{
    public function index(): JsonResponse
    {
        $users = User::query()
            ->with('role:id,name,label')
            ->orderBy('name')
            ->orderBy('email')
            ->get();

        return response()->json([
            'users' => UserResource::collection($users),
            'roles' => Role::query()
                ->select(['id', 'name', 'label'])
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(CreateUserRequest $request): JsonResponse
    {
        $data = $request->payload();
        $giteaUsername = $this->normalizeGiteaUsername($data['giteaUsername'] ?? null);

        $name = isset($data['name']) ? trim((string) $data['name']) : null;
        $email = isset($data['email']) ? mb_strtolower(trim((string) $data['email'])) : null;
        $avatarUrl = null;

        if ($giteaUsername !== null) {
            // Ambil nama, email, dan avatar dari akun Gitea agar Super Admin
            // cukup memasukkan username Gitea saja.
            $profile = app(GiteaService::class)->fetchGiteaUserProfile($giteaUsername, fresh: true);

            if ($profile === null) {
                throw new ApiException(422, "Akun Gitea @{$giteaUsername} tidak ditemukan atau tidak dapat dibaca.");
            }

            if (is_string($profile['email']) && $profile['email'] !== '') {
                $email = mb_strtolower($profile['email']);
            }

            if (is_string($profile['name']) && $profile['name'] !== '') {
                $name = $profile['name'];
            }

            $avatarUrl = $profile['avatarUrl'] ?? null;

            if ($email === null || $email === '') {
                throw new ApiException(422, "Email akun Gitea @{$giteaUsername} tidak tersedia. Minta pengguna menampilkan email publik di Gitea.");
            }
        }

        if ($name === null || $name === '' || $email === null || $email === '') {
            throw new ApiException(422, 'Nama dan email wajib diisi.');
        }

        if (User::query()->whereRaw('LOWER(email) = ?', [$email])->exists()) {
            throw new ApiException(400, 'Email sudah terdaftar');
        }

        $password = $data['password'] ?? null;
        $passwordHash = is_string($password) && $password !== ''
            ? Hash::make($password)
            : null;
        $hasPassword = $passwordHash !== null;
        $expiresDays = max(1, (int) config('taskmanager.email_verify_days', 7));

        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'role_id' => $data['roleId'],
            'is_active' => true,
            'password_hash' => $passwordHash,
            'email_verified_at' => $hasPassword ? now() : null,
            'gitea_username' => $giteaUsername,
            'avatar_url' => $avatarUrl,
        ]);

        $rawToken = null;

        if (! $hasPassword) {
            $rawToken = bin2hex(random_bytes(32));
            $user->forceFill([
                'email_verification_token' => hash('sha256', $rawToken),
                'email_verification_expires' => now()->addDays($expiresDays),
            ]);
        }

        $user->save();

        $emailSent = false;

        if ($rawToken !== null) {
            $verifyUrl = rtrim((string) config('taskmanager.frontend_url'), '/')
                .'/verify-email?token='.$rawToken;

            try {
                Mail::to($user->email)->send(new EmailVerificationMail(
                    $user,
                    $verifyUrl,
                    $expiresDays,
                    (string) optional($user->role)->label,
                ));
                $emailSent = true;
            } catch (\Throwable $exception) {
                report($exception);
            }
        }

        return response()->json([
            'user' => new UserResource($user->load('role')),
            'emailSent' => $emailSent,
        ], 201);
    }

    public function resendVerification(string $id): JsonResponse
    {
        $user = User::query()->with('role')->find($id);

        if ($user === null) {
            throw new ApiException(404, 'User not found');
        }

        if ($user->email_verification_token === null) {
            throw new ApiException(422, 'Akun ini tidak sedang menunggu verifikasi email.');
        }

        $expiresDays = max(1, (int) config('taskmanager.email_verify_days', 7));
        $rawToken = bin2hex(random_bytes(32));

        $user->forceFill([
            'email_verification_token' => hash('sha256', $rawToken),
            'email_verification_expires' => now()->addDays($expiresDays),
        ])->save();

        $verifyUrl = rtrim((string) config('taskmanager.frontend_url'), '/')
            .'/verify-email?token='.$rawToken;

        try {
            Mail::to($user->email)->send(new EmailVerificationMail(
                $user,
                $verifyUrl,
                $expiresDays,
                (string) optional($user->role)->label,
            ));
        } catch (\Throwable $exception) {
            report($exception);

            throw new ApiException(
                502,
                'Gagal mengirim email verifikasi. Periksa konfigurasi SMTP: '.$exception->getMessage(),
            );
        }

        return response()->json([
            'message' => 'Email verifikasi sudah dikirim ulang.',
            'emailSent' => true,
        ]);
    }

    public function update(UpdateUserRequest $request, string $id): JsonResponse
    {
        $user = User::query()->with('role')->find($id);

        if ($user === null) {
            throw new ApiException(404, 'User not found');
        }

        $data = $request->payload();
        $isSelf = $request->user()?->id === $user->id;

        $nextRoleId = $data['roleId'] ?? $user->role_id;
        $nextActive = $data['isActive'] ?? (bool) $user->is_active;
        $roleChanged = array_key_exists('roleId', $data) && $nextRoleId !== $user->role_id;
        $deactivated = array_key_exists('isActive', $data) && ! $nextActive;

        if ($isSelf && ($roleChanged || $deactivated)) {
            throw new ApiException(400, 'Kamu tidak bisa mengubah role atau menonaktifkan akunmu sendiri.');
        }

        // Jangan sampai platform kehilangan Superadmin aktif terakhir.
        $wasSuperAdmin = $user->role?->name === 'super_admin' && $user->is_active;
        $willBeSuperAdmin = $nextActive
            && Role::query()->whereKey($nextRoleId)->where('name', 'super_admin')->exists();

        if ($wasSuperAdmin && ! $willBeSuperAdmin) {
            $otherActiveSuperAdmins = User::query()
                ->whereKeyNot($user->id)
                ->where('is_active', true)
                ->whereHas('role', fn ($query) => $query->where('name', 'super_admin'))
                ->exists();

            if (! $otherActiveSuperAdmins) {
                throw new ApiException(400, 'Harus ada minimal satu Superadmin aktif.');
            }
        }

        $patch = [];

        if (array_key_exists('name', $data)) {
            $patch['name'] = $data['name'];
        }

        if (array_key_exists('email', $data)) {
            $patch['email'] = mb_strtolower($data['email']);
        }

        if (array_key_exists('giteaUsername', $data)) {
            $patch['gitea_username'] = $this->normalizeGiteaUsername($data['giteaUsername']);
        }

        if (array_key_exists('roleId', $data)) {
            $patch['role_id'] = $data['roleId'];
        }

        if (array_key_exists('isActive', $data)) {
            $patch['is_active'] = $data['isActive'];
        }

        if (array_key_exists('password', $data)) {
            $patch['password_hash'] = Hash::make($data['password']);
        }

        if ($patch !== []) {
            $user->update($patch);
        }

        return response()->json([
            'user' => new UserResource($user->refresh()->load('role')),
        ]);
    }

    private function normalizeGiteaUsername(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
