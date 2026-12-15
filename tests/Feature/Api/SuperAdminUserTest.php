<?php

use App\Mail\EmailVerificationMail;
use App\Models\Role;
use App\Models\User;
use App\Support\Jwt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

function superAdminContext(): array
{
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => ['workspaces.manage'],
    ]);
    $memberRole = Role::factory()->create([
        'name' => 'member',
        'label' => 'Member',
        'permissions' => ['cards.manage'],
    ]);

    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    return compact('superAdmin', 'superAdminRole', 'adminRole', 'memberRole');
}

it('lets a superadmin create a user with a role', function () {
    ['superAdmin' => $superAdmin, 'adminRole' => $adminRole] = superAdminContext();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'name' => 'Admin Baru',
            'email' => 'admin.baru@agsatu.net',
            'password' => 'rahasia123',
            'roleId' => $adminRole->id,
        ])
        ->assertCreated()
        ->assertJsonPath('user.email', 'admin.baru@agsatu.net')
        ->assertJsonPath('user.role.name', 'admin')
        ->assertJsonPath('user.isActive', true);

    $this->assertDatabaseHas('users', [
        'email' => 'admin.baru@agsatu.net',
        'role_id' => $adminRole->id,
        'is_active' => true,
    ]);
});

it('forbids non-superadmins from managing users', function () {
    ['adminRole' => $adminRole] = superAdminContext();
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/super-admin/users')
        ->assertForbidden();
});

it('updates a user role and activity', function () {
    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole, 'adminRole' => $adminRole] = superAdminContext();

    $target = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($superAdmin))
        ->patchJson("/api/super-admin/users/{$target->id}", [
            'roleId' => $adminRole->id,
            'isActive' => false,
        ])
        ->assertOk()
        ->assertJsonPath('user.role.name', 'admin')
        ->assertJsonPath('user.isActive', false);

    expect($target->refresh()->is_active)->toBeFalse();
});

it('prevents a superadmin from demoting or deactivating themselves', function () {
    ['superAdmin' => $superAdmin, 'adminRole' => $adminRole] = superAdminContext();

    $this->withToken(Jwt::sign($superAdmin))
        ->patchJson("/api/super-admin/users/{$superAdmin->id}", ['isActive' => false])
        ->assertStatus(400);

    $this->withToken(Jwt::sign($superAdmin))
        ->patchJson("/api/super-admin/users/{$superAdmin->id}", ['roleId' => $adminRole->id])
        ->assertStatus(400);
});

it('keeps at least one active superadmin', function () {
    ['superAdmin' => $superAdmin, 'superAdminRole' => $superAdminRole] = superAdminContext();

    $second = User::factory()->create(['role_id' => $superAdminRole->id]);

    // Menonaktifkan salah satu (bukan diri sendiri) boleh.
    $this->withToken(Jwt::sign($superAdmin))
        ->patchJson("/api/super-admin/users/{$second->id}", ['isActive' => false])
        ->assertOk();

    // Sekarang hanya tersisa satu superadmin aktif (dirinya) — tidak boleh dinonaktifkan.
    $this->withToken(Jwt::sign($superAdmin))
        ->patchJson("/api/super-admin/users/{$superAdmin->id}", ['isActive' => false])
        ->assertStatus(400);
});

it('blocks login and existing tokens for deactivated users', function () {
    ['memberRole' => $memberRole] = superAdminContext();

    $inactive = User::factory()->create([
        'role_id' => $memberRole->id,
        'password_hash' => Hash::make('rahasia123'),
        'is_active' => false,
    ]);

    $this->postJson('/api/auth/login', [
        'email' => $inactive->email,
        'password' => 'rahasia123',
    ])->assertStatus(403);

    $this->withToken(Jwt::sign($inactive))
        ->getJson('/api/auth/me')
        ->assertStatus(403);
});

it('validates duplicate emails when creating users', function () {
    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = superAdminContext();
    $existing = User::factory()->create();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'name' => 'Duplikat',
            'email' => $existing->email,
            'password' => 'rahasia123',
            'roleId' => $memberRole->id,
        ])
        ->assertStatus(400)
        ->assertJsonPath('error', 'Validation failed');
});

it('creates a user pending email verification and sends a verification email', function () {
    Mail::fake();
    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = superAdminContext();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'name' => 'Member Baru',
            'email' => 'member.baru@agsatu.net',
            'roleId' => $memberRole->id,
        ])
        ->assertCreated()
        ->assertJsonPath('emailSent', true);

    $user = User::query()->where('email', 'member.baru@agsatu.net')->firstOrFail();

    expect($user->email_verification_token)->not->toBeNull()
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->password_hash)->toBeNull();

    $verifyUrl = null;
    Mail::assertSent(EmailVerificationMail::class, function (EmailVerificationMail $mail) use (&$verifyUrl): bool {
        $verifyUrl = $mail->verifyUrl;

        return true;
    });
    expect($verifyUrl)->not->toBeNull();

    // Sebelum verifikasi: login ditolak.
    $this->postJson('/api/auth/login', [
        'email' => 'member.baru@agsatu.net',
        'password' => 'apa-saja-123',
    ])->assertStatus(403);

    parse_str((string) parse_url((string) $verifyUrl, PHP_URL_QUERY), $query);
    $token = (string) ($query['token'] ?? '');
    expect($token)->not->toBe('');

    $this->postJson('/api/auth/verify-email', [
        'token' => $token,
        'password' => 'passwordBaru123',
    ])->assertOk();

    // Setelah verifikasi: login berhasil.
    $this->postJson('/api/auth/login', [
        'email' => 'member.baru@agsatu.net',
        'password' => 'passwordBaru123',
    ])->assertOk();
});

it('rejects verifying email with an invalid token', function () {
    $this->postJson('/api/auth/verify-email', [
        'token' => str_repeat('a', 64),
        'password' => 'passwordBaru123',
    ])->assertStatus(400);
});

it('resends the verification email for a pending user', function () {
    Mail::fake();
    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = superAdminContext();

    $created = $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'name' => 'Pending',
            'email' => 'pending@agsatu.net',
            'roleId' => $memberRole->id,
        ])
        ->assertCreated();

    $userId = $created->json('user.id');

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson("/api/super-admin/users/{$userId}/resend-verification")
        ->assertOk()
        ->assertJsonPath('emailSent', true);

    Mail::assertSent(EmailVerificationMail::class, 2);

    // Akun yang sudah terverifikasi (punya password) tidak bisa dikirim ulang.
    $verified = $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'name' => 'Verified',
            'email' => 'verified@agsatu.net',
            'password' => 'rahasia123',
            'roleId' => $memberRole->id,
        ])
        ->assertCreated();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson("/api/super-admin/users/{$verified->json('user.id')}/resend-verification")
        ->assertStatus(422);
});
