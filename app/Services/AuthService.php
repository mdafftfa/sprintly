<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Mail\PasswordResetMail;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Services\Gitea\GiteaClient;
use App\Support\PatCipher;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Throwable;

class AuthService
{
    /**
     * @param  array{email: string, name: string, password: string}  $data
     */
    public function register(array $data): User
    {
        if ((GiteaSetting::query()->find(1)?->configuredOrganizations() ?? []) !== []) {
            throw new ApiException(
                403,
                'Registrasi lokal tidak tersedia. Masuk melalui Gitea setelah akun Anda menjadi anggota organisasi Gitea yang dikonfigurasi Superadmin.',
            );
        }

        if (User::where('email', $data['email'])->exists()) {
            throw new ApiException(409, 'Email already registered');
        }

        return User::create([
            'role_id' => Role::defaultId(),
            'email' => $data['email'],
            'name' => $data['name'],
            'password_hash' => Hash::make($data['password']),
        ])->load('role');
    }

    /**
     * @param  array{email: string, password: string}  $credentials
     */
    public function login(array $credentials): User
    {
        $user = User::where('email', $credentials['email'])->first();

        if ($user === null) {
            throw new ApiException(401, 'Invalid email or password');
        }

        if ($user->email_verification_token !== null) {
            throw new ApiException(
                403,
                'Akun belum diverifikasi. Silakan cek email kamu dan verifikasi akun terlebih dahulu.',
            );
        }

        if (blank($user->password_hash)) {
            throw new ApiException(
                401,
                'Akun ini terdaftar via Gitea dan belum punya password. Silakan login dengan tombol "Masuk dengan Gitea".',
            );
        }

        if (! $user->is_active) {
            throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
        }

        if (! Hash::check($credentials['password'], $user->password_hash)) {
            throw new ApiException(401, 'Invalid email or password');
        }

        $user->loadMissing('role');

        if ($user->role?->name !== 'super_admin') {
            app(GiteaService::class)->requireConfiguredOrganizationMembership(
                $user->gitea_username,
                $user->email,
            );
        }

        return $user;
    }

    public function updateGiteaPat(User $user, string $pat, ?string $username): User
    {
        $client = new GiteaClient($pat);

        try {
            $giteaUser = $client->testConnection();
        } catch (Throwable) {
            throw new ApiException(
                400,
                'PAT tidak valid atau gagal terhubung ke Gitea. Periksa kembali token-nya.',
            );
        }

        $user->update([
            'gitea_pat' => PatCipher::encrypt($pat),
            'gitea_username' => $username ?: ($giteaUser['login'] ?? null),
        ]);

        return $user->refresh();
    }

    public function removeGiteaPat(User $user): User
    {
        $user->update([
            'gitea_pat' => null,
            'gitea_username' => null,
            'gitea_oauth_access_token' => null,
            'gitea_oauth_refresh_token' => null,
            'gitea_oauth_expires_at' => null,
        ]);

        return $user->refresh();
    }

    /**
     * Selalu "sukses" tanpa membedakan email terdaftar atau tidak, supaya
     * orang lain tidak bisa menebak email mana yang punya akun.
     */
    public function requestPasswordReset(string $email): void
    {
        $user = User::where('email', $email)->first();

        if ($user === null) {
            return;
        }

        $rawToken = bin2hex(random_bytes(32));

        $user->update([
            'password_reset_token' => hash('sha256', $rawToken),
            'password_reset_expires' => now()->addHour(),
        ]);

        $resetUrl = rtrim((string) config('taskmanager.frontend_url'), '/')
            .'/reset-password?token='.$rawToken;

        try {
            Mail::to($user->email)->send(new PasswordResetMail($user, $resetUrl));
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public function resetPassword(string $rawToken, string $newPassword): void
    {
        $user = User::where('password_reset_token', hash('sha256', $rawToken))->first();

        if (
            $user === null
            || $user->password_reset_expires === null
            || $user->password_reset_expires->isPast()
        ) {
            throw new ApiException(
                400,
                'Link reset password tidak valid atau sudah kedaluwarsa. Minta link baru.',
            );
        }

        $user->update([
            'password_hash' => Hash::make($newPassword),
            'password_reset_token' => null,
            'password_reset_expires' => null,
        ]);
    }

    /**
     * Verifikasi email + set password dari tautan email verifikasi.
     */
    public function verifyEmail(string $rawToken, string $newPassword): User
    {
        $user = User::where('email_verification_token', hash('sha256', $rawToken))->first();

        if ($user === null) {
            throw new ApiException(
                400,
                'Link verifikasi tidak valid atau sudah digunakan. Minta Superadmin mengirim ulang.',
            );
        }

        $expires = $user->email_verification_expires;

        if ($expires === null || Carbon::parse($expires)->isPast()) {
            throw new ApiException(
                400,
                'Link verifikasi sudah kedaluwarsa. Minta Superadmin mengirim ulang.',
            );
        }

        $user->forceFill([
            'password_hash' => Hash::make($newPassword),
            'email_verified_at' => now(),
            'email_verification_token' => null,
            'email_verification_expires' => null,
            'is_active' => true,
        ])->save();

        return $user->refresh()->loadMissing('role');
    }
}
