<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\SuperAdmin\CreateUserRequest;
use App\Http\Requests\SuperAdmin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;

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

        $user = User::create([
            'name' => $data['name'],
            'email' => mb_strtolower($data['email']),
            'password_hash' => Hash::make($data['password']),
            'role_id' => $data['roleId'],
            'is_active' => true,
        ]);

        return response()->json(
            ['user' => new UserResource($user->load('role'))],
            201,
        );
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
}
