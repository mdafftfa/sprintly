<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

function pulseBasic(User $user, string $password = 'password'): array
{
    return [
        'Authorization' => 'Basic '.base64_encode($user->email.':'.$password),
    ];
}

it('protects the pulse dashboard with basic auth and a superadmin gate', function () {
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => [],
    ]);
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => [],
    ]);

    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $this->get('/pulse')->assertStatus(401);

    $this->withHeaders(pulseBasic($admin))
        ->get('/pulse')
        ->assertForbidden();

    $this->withHeaders(pulseBasic($superAdmin))
        ->get('/pulse')
        ->assertOk();
});

it('rejects inactive superadmin and wrong password for pulse', function () {
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => [],
    ]);

    $inactive = User::factory()->create([
        'role_id' => $superAdminRole->id,
        'is_active' => false,
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    $this->withHeaders(pulseBasic($inactive))->get('/pulse')->assertStatus(401);
    $this->withHeaders(pulseBasic($superAdmin, 'salah-password'))->get('/pulse')->assertStatus(401);
});

it('allows pulse cached values to be unserialized', function () {
    $store = Cache::store('database');
    $key = 'pulse-serialization:'.uniqid();

    $store->put($key, [
        collect([1, 2, 3]),
        (object) ['value' => 1],
        CarbonImmutable::now(),
    ], 10);

    $value = $store->get($key);
    $store->forget($key);

    expect($value[0])->toBeInstanceOf(Collection::class)
        ->and($value[1])->toBeInstanceOf(stdClass::class)
        ->and($value[2])->toBeInstanceOf(CarbonImmutable::class);
});
