<?php

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

it('creates a verified active super admin and ensures default roles exist', function () {
    expect(Role::query()->count())->toBe(0);

    $this->artisan('app:create-superadmin', [
        '--name' => 'Root Admin',
        '--email' => 'Root@Example.com',
        '--password' => 'RahasiaKuat#1',
    ])->assertSuccessful();

    $user = User::query()->with('role')->where('email', 'root@example.com')->first();

    expect($user)->not->toBeNull()
        ->and($user?->role?->name)->toBe('super_admin')
        ->and($user?->is_active)->toBeTrue()
        ->and($user?->email_verified_at)->not->toBeNull()
        ->and(Hash::check('RahasiaKuat#1', (string) $user?->password_hash))->toBeTrue();

    expect(Role::query()->pluck('name')->sort()->values()->all())
        ->toBe(['admin', 'member', 'super_admin']);
});

it('prompts for missing details when run interactively', function () {
    $this->artisan('app:create-superadmin')
        ->expectsQuestion('Nama Super Admin', 'Admin Interaktif')
        ->expectsQuestion('Email Super Admin', 'interaktif@example.com')
        ->expectsQuestion('Kata sandi (minimal 8 karakter)', 'RahasiaKuat#1')
        ->expectsQuestion('Ulangi kata sandi', 'RahasiaKuat#1')
        ->assertSuccessful();

    expect(User::query()->where('email', 'interaktif@example.com')->value('name'))->toBe('Admin Interaktif');
});

it('rejects an existing email without creating a second account', function () {
    User::factory()->create(['email' => 'root@example.com']);

    $this->artisan('app:create-superadmin', [
        '--name' => 'Root Admin',
        '--email' => 'root@example.com',
        '--password' => 'RahasiaKuat#1',
    ])->assertFailed();

    expect(User::query()->where('email', 'root@example.com')->count())->toBe(1);
});

it('rejects a password confirmation mismatch without creating an account', function () {
    $this->artisan('app:create-superadmin')
        ->expectsQuestion('Nama Super Admin', 'Admin Interaktif')
        ->expectsQuestion('Email Super Admin', 'interaktif@example.com')
        ->expectsQuestion('Kata sandi (minimal 8 karakter)', 'RahasiaKuat#1')
        ->expectsQuestion('Ulangi kata sandi', 'RahasiaKuat#2')
        ->assertFailed();

    expect(User::query()->where('email', 'interaktif@example.com')->exists())->toBeFalse();
});

it('rejects a password shorter than 8 characters', function () {
    $this->artisan('app:create-superadmin', [
        '--name' => 'Root Admin',
        '--email' => 'root@example.com',
        '--password' => 'pendek',
    ])->assertFailed();

    expect(User::query()->where('email', 'root@example.com')->exists())->toBeFalse();
});
