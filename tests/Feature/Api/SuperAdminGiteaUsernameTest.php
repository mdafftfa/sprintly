<?php

use App\Mail\EmailVerificationMail;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

/**
 * @return array{superAdmin: User, adminRole: Role, memberRole: Role}
 */
function giteaAdminRoles(): array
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
    $memberRole = Role::factory()->default()->create();
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    return ['superAdmin' => $superAdmin, 'adminRole' => $adminRole, 'memberRole' => $memberRole];
}

function configureGiteaSharedAccount(): void
{
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'shared-gitea-id';
    $setting->gitea_username = 'shared-gitea-user';
    $setting->gitea_oauth_access_token = bin2hex(random_bytes(8));
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->organizations = ['agsatu'];
    $setting->save();
}

/**
 * @param  array<string, array<string, mixed>>  $profiles
 */
function fakeGiteaProfiles(array $profiles): void
{
    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/users/*' => function (Request $request) use ($profiles) {
            $path = parse_url($request->url(), PHP_URL_PATH) ?? '';
            $username = basename($path);
            $profile = $profiles[$username] ?? null;

            return $profile === null
                ? Http::response(['message' => 'not found'], 404)
                : Http::response($profile);
        },
    ]);
}

/**
 * @param  array<int, string>  $logins
 */
function configureGiteaOrgMembers(array $logins): void
{
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);
    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response(
            collect($logins)->map(fn (string $login): array => ['login' => $login])->all(),
        ),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'shared-gitea-id';
    $setting->gitea_username = 'shared-gitea-user';
    $setting->gitea_oauth_access_token = bin2hex(random_bytes(8));
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->organizations = ['agsatu'];
    $setting->save();
}

it('creates a user from the Gitea username only and emails the Gitea address', function () {
    Mail::fake();
    configureGiteaSharedAccount();

    $email = 'daffa.gitea'.'@'.'example.test';

    fakeGiteaProfiles([
        'daffa-gitea' => [
            'id' => 42,
            'login' => 'daffa-gitea',
            'full_name' => 'Daffa Gitea',
            'email' => $email,
            'avatar_url' => 'https://gitea.test/avatar.png',
        ],
    ]);

    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = giteaAdminRoles();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'giteaUsername' => 'daffa-gitea',
            'roleId' => $memberRole->id,
        ])
        ->assertCreated()
        ->assertJsonPath('user.giteaUsername', 'daffa-gitea')
        ->assertJsonPath('user.email', $email)
        ->assertJsonPath('user.name', 'Daffa Gitea')
        ->assertJsonPath('emailSent', true);

    $this->assertDatabaseHas('users', [
        'email' => $email,
        'name' => 'Daffa Gitea',
        'gitea_username' => 'daffa-gitea',
        'role_id' => $memberRole->id,
    ]);

    Mail::assertSent(
        EmailVerificationMail::class,
        fn (EmailVerificationMail $mail): bool => $mail->hasTo($email),
    );
});

it('rejects a duplicate Gitea username case-insensitively', function () {
    configureGiteaSharedAccount();
    fakeGiteaProfiles([]);

    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = giteaAdminRoles();

    User::factory()->create(['gitea_username' => 'daffa-gitea']);

    $response = $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'giteaUsername' => 'Daffa-Gitea',
            'roleId' => $memberRole->id,
        ])
        ->assertStatus(400);

    expect(collect($response->json('details'))->pluck('field'))->toContain('giteaUsername');
});

it('rejects a Gitea username that does not exist', function () {
    configureGiteaSharedAccount();
    fakeGiteaProfiles([]);

    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = giteaAdminRoles();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'giteaUsername' => 'ghost-user',
            'roleId' => $memberRole->id,
        ])
        ->assertStatus(422);
});

it('rejects when the Gitea profile has no public email', function () {
    configureGiteaSharedAccount();
    fakeGiteaProfiles([
        'daffa-gitea' => [
            'login' => 'daffa-gitea',
            'full_name' => 'Daffa Gitea',
            'email' => null,
        ],
    ]);

    ['superAdmin' => $superAdmin, 'memberRole' => $memberRole] = giteaAdminRoles();

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/super-admin/users', [
            'giteaUsername' => 'daffa-gitea',
            'roleId' => $memberRole->id,
        ])
        ->assertStatus(422);
});

it('lists an admin in an organization by Gitea username even when the email differs', function () {
    configureGiteaOrgMembers(['daffa-gitea']);

    ['superAdmin' => $viewer, 'adminRole' => $adminRole] = giteaAdminRoles();

    $admin = User::factory()->create([
        'name' => 'Admin Gitea',
        'gitea_username' => 'daffa-gitea',
        'role_id' => $adminRole->id,
    ]);

    Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $admin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations/agsatu')
        ->assertOk()
        ->assertJsonPath('members.0.id', $admin->id)
        ->assertJsonPath('members.0.email', $admin->email);
});

it('does not expose a superadmin in the organization member list', function () {
    configureGiteaOrgMembers(['super-gitea', 'daffa-gitea']);

    ['superAdmin' => $viewer, 'adminRole' => $adminRole] = giteaAdminRoles();

    $superAdminRole = Role::query()->where('name', 'super_admin')->firstOrFail();

    $superAdmin = User::factory()->create([
        'name' => 'Super Gitea',
        'gitea_username' => 'super-gitea',
        'role_id' => $superAdminRole->id,
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Gitea',
        'gitea_username' => 'daffa-gitea',
        'role_id' => $adminRole->id,
    ]);

    Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $members = collect(
        $this->withToken(Jwt::sign($viewer))
            ->getJson('/api/organizations/agsatu')
            ->assertOk()
            ->json('members'),
    )->pluck('id');

    expect($members)->toContain($admin->id);
    expect($members)->not->toContain($superAdmin->id);
});
