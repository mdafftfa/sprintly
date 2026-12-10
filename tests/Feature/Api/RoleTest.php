<?php

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;

it('gives every new user the default role with its permissions', function () {
    Role::factory()->default()->create();

    $response = $this->postJson('/api/auth/register', [
        'name' => 'Role Person',
        'email' => 'role@example.com',
        'password' => 'secret123',
    ])->assertCreated();

    expect($response->json('user.role.name'))->toBe('member')
        ->and($response->json('user.role.label'))->toBe('Member')
        ->and($response->json('user.role.permissions'))->toBe(['cards.manage', 'docs.manage', 'reports.view']);

    $this->withToken($response->json('token'))
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('user.role.name', 'member')
        ->assertJsonPath('user.role.label', 'Member');
});

it('checks permissions against the user role', function () {
    $superAdmin = Role::factory()->create(['name' => 'super_admin', 'permissions' => ['*']]);
    $basic = Role::factory()->create(['name' => 'basic', 'permissions' => ['cards.manage']]);

    expect($superAdmin->allows('users.manage'))->toBeTrue()
        ->and($basic->allows('cards.manage'))->toBeTrue()
        ->and($basic->allows('users.manage'))->toBeFalse();

    expect(User::factory()->create(['role_id' => $basic->id])->hasPermission('cards.manage'))->toBeTrue()
        ->and(User::factory()->create()->hasPermission('cards.manage'))->toBeFalse();
});

it('updates the existing default role display label to Member', function () {
    $role = Role::factory()->default()->create(['label' => 'User']);

    $this->seed(RoleSeeder::class);

    expect($role->refresh()->label)->toBe('Member');
});

it('seeds only the Super Admin, Admin and Member roles', function () {
    $this->seed(RoleSeeder::class);

    expect(Role::query()->orderBy('name')->pluck('label', 'name')->all())->toBe([
        'admin' => 'Admin',
        'member' => 'Member',
        'super_admin' => 'Super Admin',
    ]);
});
