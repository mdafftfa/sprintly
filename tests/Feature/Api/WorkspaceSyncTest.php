<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\ChecklistItem;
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
                'default_branch' => 'master',
                'created_at' => '2024-03-15T10:00:00Z',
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
        'gitea_default_branch' => 'master',
        'gitea_repo_url' => 'https://gitea.test/agsatu/sprintly',
        'gitea_repo_avatar_url' => 'https://gitea.test/repo-avatars/sprintly',
    ]);
    $this->assertDatabaseHas('workspaces', [
        'gitea_repo_owner' => 'yakuzaa',
        'gitea_repo_name' => 'pd-pasar',
    ]);

    expect(Workspace::query()->where('gitea_repo_name', 'sprintly')->firstOrFail()->gitea_repo_created_at)->not->toBeNull();
    $this->assertDatabaseHas('workspace_members', [
        'user_id' => $superAdmin->id,
        'role' => 'owner',
        'status' => 'accepted',
    ]);

    // Setiap workspace baru otomatis mendapat board "Sprint 1 - <nama fitur>" dengan 4 status default.
    $sprintly = Workspace::query()->where('gitea_repo_name', 'sprintly')->firstOrFail();
    $board = $sprintly->boards()->where('title', 'Sprint 1 - sprintly')->first();
    expect($board)->not->toBeNull()
        ->and($board->statuses()->orderBy('position')->pluck('title')->all())
        ->toBe(['To Do', 'In Progress', 'Review / Testing', 'Done']);

    // Board baru juga berisi card awal yang tersebar di keempat status.
    $statusTitles = $board->statuses()->pluck('title', 'id');
    $cards = Card::query()->whereIn('status_id', $statusTitles->keys())->get();
    $cardsByStatus = collect(['To Do', 'In Progress', 'Review / Testing', 'Done'])
        ->mapWithKeys(fn (string $title): array => [
            $title => $cards->filter(
                fn (Card $card): bool => $statusTitles[$card->status_id] === $title,
            )->count(),
        ])
        ->all();

    expect([
        'total' => $cards->count(),
        'byStatus' => $cardsByStatus,
        'withDescription' => $cards->filter(fn (Card $card): bool => filled($card->description))->count(),
        'checklistItems' => ChecklistItem::query()->whereIn('card_id', $cards->pluck('id'))->count(),
    ])->toBe([
        'total' => 6,
        'byStatus' => [
            'To Do' => 2,
            'In Progress' => 1,
            'Review / Testing' => 1,
            'Done' => 2,
        ],
        'withDescription' => 6,
        'checklistItems' => 12,
    ]);

    // Dijalankan ulang: tidak boleh membuat duplikat.
    $this->withToken($token)
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.created', 0)
        ->assertJsonPath('sync.existing', 3);

    // Sync ulang tidak boleh menduplikasi workspace/board default.
    expect([
        'workspaces' => Workspace::query()->count(),
        'boards' => Board::query()->count(),
    ])->toBe([
        'workspaces' => 3,
        'boards' => 3,
    ]);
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
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response([
            ['login' => 'admin-gitea', 'full_name' => 'Admin Gitea'],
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
    $admin = User::factory()->create([
        'role_id' => $adminRole->id,
        'gitea_username' => 'admin-gitea',
    ]);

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

it('removes workspaces whose Gitea repo was deleted', function () {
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
            ],
        ]),
    ]);

    createSyncGiteaSetting(['agsatu']);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    $kept = Workspace::create([
        'name' => 'sprintly',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $deleted = Workspace::create([
        'name' => 'repo-lama',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'repo-lama',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.deleted', 1)
        ->assertJsonPath('sync.existing', 1);

    $this->assertDatabaseHas('workspaces', ['id' => $kept->id]);
    $this->assertDatabaseMissing('workspaces', ['id' => $deleted->id]);
});

it('removes workspaces that are not connected to any Gitea repo', function () {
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
            ],
        ]),
    ]);

    createSyncGiteaSetting(['agsatu']);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    $connected = Workspace::create([
        'name' => 'sprintly',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    // Workspace tanpa koneksi Gitea.
    $unconnected = Workspace::create([
        'name' => 'jj',
        'owner_id' => $superAdmin->id,
    ]);

    // Workspace di organisasi yang tidak dikonfigurasi superadmin.
    $foreignOrg = Workspace::create([
        'name' => 'simpan-pinjam',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'yakuzaa-v2',
        'gitea_repo_name' => 'simpan-pinjam',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.deleted', 2);

    $this->assertDatabaseHas('workspaces', ['id' => $connected->id]);
    $this->assertDatabaseMissing('workspaces', ['id' => $unconnected->id]);
    $this->assertDatabaseMissing('workspaces', ['id' => $foreignOrg->id]);
});

it('does not delete workspaces when an organization cannot be read', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/repos*' => Http::response(['message' => 'forbidden'], 403),
    ]);

    createSyncGiteaSetting(['agsatu']);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);

    $workspace = Workspace::create([
        'name' => 'sprintly',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertOk()
        ->assertJsonPath('sync.deleted', 0);

    $this->assertDatabaseHas('workspaces', ['id' => $workspace->id]);
});

it('forbids members without the gitea permission from syncing', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->postJson('/api/workspaces/sync-gitea')
        ->assertForbidden();
});
