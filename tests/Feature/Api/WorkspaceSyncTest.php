<?php

use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;
use Illuminate\Support\Facades\Http;

function createSyncGiteaSetting(array $organizations): GiteaSetting
{
    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'shared-gitea-id';
    $setting->gitea_username = 'shared-gitea-user';
    $setting->gitea_oauth_access_token = 'shared-gitea-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->organizations = $organizations;
    $setting->save();

    return $setting;
}

it('creates one workspace per Gitea repo and is idempotent', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/repos*' => Http::response([
            [
                'name' => 'sprintly',
                'full_name' => 'agsatu/sprintly',
                'private' => true,
                'description' => 'Project management',
                'html_url' => 'https://gitea.test/agsatu/sprintly',
                'avatar_url' => 'https://gitea.test/repo-avatars/sprintly',
                'owner' => ['avatar_url' => 'https://gitea.test/avatars/agsatu'],
            ],
            [
                'name' => 'wiki',
                'full_name' => 'agsatu/wiki',
                'private' => false,
                'description' => null,
                'html_url' => 'https://gitea.test/agsatu/wiki',
            ],
        ]),
        'https://gitea.test/api/v1/orgs/yakuzaa/repos*' => Http::response([
            [
                'name' => 'pd-pasar',
                'full_name' => 'yakuzaa/pd-pasar',
                'private' => true,
                'description' => 'Pasar digital',
                'html_url' => 'https://gitea.test/yakuzaa/pd-pasar',
            ],
        ]),
    ]);

    createSyncGiteaSetting(['agsatu', 'yakuzaa']);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);
    $token = Jwt::sign($superAdmin);

    $this->withToken($token)
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.created', 3)
        ->assertJsonPath('sync.existing', 0)
        ->assertJsonPath('sync.total', 3);

    $this->assertDatabaseHas('workspaces', [
        'owner_id' => $superAdmin->id,
        'name' => 'sprintly',
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
        'gitea_repo_url' => 'https://gitea.test/agsatu/sprintly',
        'gitea_repo_avatar_url' => 'https://gitea.test/repo-avatars/sprintly',
    ]);
    $this->assertDatabaseHas('workspaces', [
        'gitea_repo_owner' => 'yakuzaa',
        'gitea_repo_name' => 'pd-pasar',
    ]);
    $this->assertDatabaseHas('workspace_members', [
        'user_id' => $superAdmin->id,
        'role' => 'owner',
        'status' => 'accepted',
    ]);

    // Dijalankan ulang: tidak boleh membuat duplikat.
    $this->withToken($token)
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.created', 0)
        ->assertJsonPath('sync.existing', 3);

    expect(Workspace::query()->count())->toBe(3);
});

it('makes an existing repo workspace visible to the syncing admin', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/repos*' => Http::response([
            [
                'name' => 'sprintly',
                'full_name' => 'agsatu/sprintly',
                'private' => true,
                'description' => 'Manajemen proyek dari Gitea',
                'html_url' => 'https://gitea.test/agsatu/sprintly',
            ],
        ]),
    ]);

    createSyncGiteaSetting(['agsatu']);

    $existing = Workspace::create([
        'name' => 'AGSATU Development',
        'description' => 'Deskripsi lama',
        'owner_id' => User::factory()->create()->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['workspaces.manage', 'gitea.manage'],
    ]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $this->withToken(Jwt::sign($admin))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.created', 0)
        ->assertJsonPath('sync.updated', 1)
        ->assertJsonPath('sync.existing', 1);

    // Nama & deskripsi workspace ditimpa mengikuti repo Gitea.
    $existing->refresh();
    expect($existing->name)->toBe('sprintly')
        ->and($existing->description)->toBe('Manajemen proyek dari Gitea');

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $existing->id,
        'user_id' => $admin->id,
        'role' => 'admin',
        'status' => 'accepted',
    ]);
});

it('forbids members without the gitea permission from syncing', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertForbidden();
});
