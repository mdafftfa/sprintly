<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * @return array{workspaceId: string, boardId: string, statusId: string, cardId: string}
 */
function provisionDashboardBoard(TestCase $test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create([
        'name' => 'Dashboard Workspace',
        'owner_id' => $owner->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $workspaceId = $workspace->id;

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspaceId,
        'title' => 'Dashboard Board',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;

    $cardId = $test->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'Assigned task',
    ])->assertCreated()->json('card.id');

    return compact('workspaceId', 'boardId', 'statusId', 'cardId');
}

function saveSharedGiteaAccount(string $username, string $accessToken): GiteaSetting
{
    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = $username;
    $setting->gitea_oauth_access_token = $accessToken;
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    return $setting;
}

it('returns 401 for role dashboards without authentication', function () {
    $this->getJson('/api/dashboard/super-admin')->assertUnauthorized();
    $this->getJson('/api/dashboard/super-admin/gitea')->assertUnauthorized();
    $this->getJson('/api/dashboard/member')->assertUnauthorized();
});

it('returns 403 when an admin requests another role dashboard', function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['users.manage', 'workspaces.manage'],
    ]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/dashboard/super-admin')
        ->assertForbidden();

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/dashboard/super-admin/gitea')
        ->assertForbidden();

    $this->withToken(Jwt::sign($admin))
        ->putJson('/api/dashboard/super-admin/gitea', ['organization' => 'yakuzaa'])
        ->assertForbidden();

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/dashboard/member')
        ->assertForbidden();
});

it('returns global platform totals to a superadmin', function () {
    $memberRole = Role::factory()->default()->create();
    $owner = User::factory()->create([
        'name' => 'Pemilik Workspace',
        'email' => 'owner@example.test',
        'role_id' => $memberRole->id,
    ]);
    provisionDashboardBoard($this, $owner);

    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => ['workspaces.manage'],
    ]);
    User::factory()->create([
        'name' => 'Rani Admin',
        'email' => 'admin@example.test',
        'role_id' => $adminRole->id,
    ]);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create([
        'name' => 'Sari Superadmin',
        'role_id' => $superAdminRole->id,
        'email' => 'superadmin@example.test',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson('/api/dashboard/super-admin')
        ->assertOk()
        ->assertJsonPath('overview.totalUsers', 3)
        ->assertJsonPath('overview.totalWorkspaces', 1)
        ->assertJsonPath('overview.activeBoards', 1)
        ->assertJsonPath('overview.activeCards', 1)
        ->assertJsonPath('roles.0.label', $adminRole->label)
        ->assertJsonPath('roles.0.users', 1)
        ->assertJsonCount(1, 'roles.0.members')
        ->assertJsonPath('roles.0.members.0.name', 'Rani Admin')
        ->assertJsonPath('roles.0.members.0.email', 'admin@example.test')
        ->assertJsonPath('roles.1.label', $memberRole->label)
        ->assertJsonPath('roles.1.users', 1)
        ->assertJsonPath('roles.1.members.0.name', 'Pemilik Workspace')
        ->assertJsonPath('roles.2.label', $superAdminRole->label)
        ->assertJsonPath('roles.2.users', 1)
        ->assertJsonPath('roles.2.members.0.email', 'superadmin@example.test')
        ->assertJsonStructure([
            'roles' => [
                '*' => [
                    'name',
                    'label',
                    'users',
                    'members' => [
                        '*' => ['id', 'name', 'email'],
                    ],
                ],
            ],
        ]);
});

it('lets superadmins select an organization and loads all its repositories', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/user/orgs*' => Http::response([
            ['username' => 'yakuzaa', 'full_name' => 'Yakuzaa'],
            ['username' => 'agsatu', 'full_name' => 'AGSATU'],
        ]),
        'https://gitea.test/api/v1/orgs/agsatu/repos*' => Http::response([
            [
                'name' => 'sprintly',
                'full_name' => 'agsatu/sprintly',
                'private' => true,
                'description' => 'Project management',
                'html_url' => 'https://gitea.test/agsatu/sprintly',
            ],
        ]),
        'https://gitea.test/api/v1/orgs/yakuzaa/repos*' => function (ClientRequest $request) {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            if (($query['page'] ?? null) === '1') {
                return Http::response(array_map(
                    fn (int $number): array => [
                        'name' => "repo-{$number}",
                        'full_name' => "yakuzaa/repo-{$number}",
                        'private' => false,
                        'description' => null,
                        'html_url' => "https://gitea.test/yakuzaa/repo-{$number}",
                    ],
                    range(1, 50),
                ));
            }

            return Http::response([
                [
                    'name' => 'repo-51',
                    'full_name' => 'yakuzaa/repo-51',
                    'private' => true,
                    'description' => 'Repository 51',
                    'html_url' => 'https://gitea.test/yakuzaa/repo-51',
                ],
            ]);
        },
    ]);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create([
        'role_id' => $superAdminRole->id,
    ]);
    saveSharedGiteaAccount('superadmin', 'super-admin-gitea-token');
    $token = Jwt::sign($superAdmin);

    $this->withToken($token)
        ->getJson('/api/dashboard/super-admin/gitea')
        ->assertOk()
        ->assertJsonPath('connected', true)
        ->assertJsonPath('organization', null)
        ->assertJsonPath('organizations.0.login', 'yakuzaa')
        ->assertJsonPath('organizations.1.login', 'agsatu')
        ->assertJsonCount(0, 'selectedOrganizations')
        ->assertJsonCount(0, 'repositories');

    $this->withToken($token)
        ->putJson('/api/dashboard/super-admin/gitea', [
            'organizations' => ['yakuzaa', 'agsatu'],
        ])
        ->assertOk()
        ->assertJsonPath('organization', 'yakuzaa')
        ->assertJsonPath('organizations.0', 'yakuzaa')
        ->assertJsonPath('organizations.1', 'agsatu');

    expect(GiteaSetting::query()->findOrFail(1)->configuredOrganizations())
        ->toBe(['yakuzaa', 'agsatu']);

    $this->withToken($token)
        ->getJson('/api/dashboard/super-admin/gitea')
        ->assertOk()
        ->assertJsonPath('organization', 'yakuzaa')
        ->assertJsonPath('selectedOrganizations.0', 'yakuzaa')
        ->assertJsonPath('selectedOrganizations.1', 'agsatu')
        ->assertJsonCount(52, 'repositories')
        ->assertJsonPath('repositories.0.fullName', 'yakuzaa/repo-1')
        ->assertJsonPath('repositories.51.fullName', 'agsatu/sprintly')
        ->assertJsonPath('repositories.51.private', true);

    Http::assertSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/orgs/yakuzaa/repos?page=2',
    ));
    Http::assertSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/orgs/agsatu/repos',
    ));
});

it('rejects organization selection outside the superadmin Gitea account', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/user/orgs*' => Http::response([
            ['username' => 'yakuzaa', 'full_name' => 'Yakuzaa'],
        ]),
    ]);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create([
        'role_id' => $superAdminRole->id,
    ]);
    saveSharedGiteaAccount('superadmin', 'super-admin-gitea-token');

    $this->withToken(Jwt::sign($superAdmin))
        ->putJson('/api/dashboard/super-admin/gitea', [
            'organizations' => ['yakuzaa', 'other-org'],
        ])
        ->assertUnprocessable()
        ->assertJsonPath('error', 'Satu atau beberapa organisasi tidak dapat diakses akun Gitea superadmin.');

    $this->assertDatabaseHas('gitea_settings', [
        'id' => 1,
        'organization' => null,
    ]);
    expect(GiteaSetting::query()->findOrFail(1)->configuredOrganizations())->toBe([]);
});

it('allows only superadmins to disconnect the shared Gitea account', function () {
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create([
        'role_id' => $superAdminRole->id,
        'gitea_oauth_access_token' => 'superadmin-shared-token',
        'gitea_oauth_refresh_token' => 'superadmin-refresh-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);
    saveSharedGiteaAccount('superadmin', 'superadmin-shared-token');

    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['workspaces.manage'],
    ]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $this->withToken(Jwt::sign($admin))
        ->deleteJson('/api/dashboard/super-admin/gitea')
        ->assertForbidden();

    $this->withToken(Jwt::sign($superAdmin))
        ->deleteJson('/api/dashboard/super-admin/gitea')
        ->assertOk()
        ->assertJsonPath('connected', false);

    expect($superAdmin->refresh()->gitea_oauth_access_token)->toBeNull();
    expect($superAdmin->gitea_oauth_refresh_token)->toBeNull();
    expect(GiteaSetting::query()->find(1)?->gitea_oauth_access_token)->toBeNull();
});

it('scopes Gitea repository access to workspace permissions', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response([
            ['login' => 'owner-gitea', 'full_name' => 'Owner Gitea'],
            ['login' => 'member-gitea', 'full_name' => 'Member Gitea'],
        ]),
        'https://gitea.test/api/v1/orgs/agsatu/repos*' => Http::response([
            [
                'name' => 'sprintly',
                'full_name' => 'agsatu/sprintly',
                'private' => true,
                'description' => 'Project management',
                'html_url' => 'https://gitea.test/agsatu/sprintly',
            ],
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly' => Http::response([
            'name' => 'sprintly',
            'full_name' => 'agsatu/sprintly',
            'private' => true,
            'description' => 'Project management',
            'html_url' => 'https://gitea.test/agsatu/sprintly',
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/issues*' => Http::response([
            ['number' => 17, 'title' => 'Fix board sync', 'state' => 'open'],
        ]),
    ]);

    $setting = saveSharedGiteaAccount('superadmin', 'superadmin-shared-token');
    $setting->organization = 'agsatu';
    $setting->save();

    $owner = User::factory()->create(['gitea_username' => 'owner-gitea']);
    $board = provisionDashboardBoard($this, $owner);
    Workspace::query()->findOrFail($board['workspaceId'])->update([
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $member = User::factory()->create(['gitea_username' => 'member-gitea']);
    WorkspaceMember::query()->create([
        'workspace_id' => $board['workspaceId'],
        'user_id' => $member->id,
        'role' => 'member',
    ]);
    $outsider = User::factory()->create(['gitea_username' => 'outsider-gitea']);

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/gitea/repos?workspaceId={$board['workspaceId']}")
        ->assertOk()
        ->assertJsonPath('connected', true)
        ->assertJsonPath('organization', 'agsatu')
        ->assertJsonCount(1, 'repos')
        ->assertJsonPath('repos.0.fullName', 'agsatu/sprintly');

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/gitea/repos?workspaceId={$board['workspaceId']}")
        ->assertOk()
        ->assertJsonPath('connected', true)
        ->assertJsonPath('organization', 'agsatu');

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/gitea/repos?cardId={$board['cardId']}")
        ->assertOk()
        ->assertJsonPath('connected', true)
        ->assertJsonPath('organization', 'agsatu')
        ->assertJsonCount(1, 'repos')
        ->assertJsonPath('repos.0.fullName', 'agsatu/sprintly')
        ->assertJsonPath('repos.0.private', true);

    // Pengguna yang belum menjadi anggota organisasi Gitea ditolak oleh gate.
    $this->withToken(Jwt::sign($outsider))
        ->getJson("/api/gitea/repos?cardId={$board['cardId']}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/gitea/repos/agsatu/sprintly/issues?cardId={$board['cardId']}")
        ->assertOk()
        ->assertJsonPath('issues.0.number', 17)
        ->assertJsonPath('issues.0.title', 'Fix board sync');

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/gitea/repos/agsatu/other-repo/issues?cardId={$board['cardId']}")
        ->assertForbidden();

    Http::assertSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/orgs/agsatu/repos',
    ) && $request->hasHeader('Authorization', 'Bearer superadmin-shared-token'));
    Http::assertNotSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/user/repos',
    ));
});

it('does not expose personal repositories before a superadmin connects an organization', function () {
    Http::preventStrayRequests();
    Http::fake();

    $user = User::factory()->create([
        'gitea_oauth_access_token' => 'workspace-admin-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);
    $board = provisionDashboardBoard($this, $user);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/gitea/repos')
        ->assertStatus(400)
        ->assertJsonPath('error', 'Validation failed')
        ->assertJsonPath('details.0.field', 'workspaceId')
        ->assertJsonPath('details.1.field', 'cardId');

    $this->withToken(Jwt::sign($user))
        ->getJson("/api/gitea/repos?workspaceId={$board['workspaceId']}")
        ->assertOk()
        ->assertJsonPath('connected', false)
        ->assertJsonPath('organization', null)
        ->assertJsonCount(0, 'repos');

    Http::assertNothingSent();
});

it("returns only the member's own tasks (assigned or created) and scoped totals", function () {
    $owner = User::factory()->create();
    $board = provisionDashboardBoard($this, $owner);

    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);
    $otherMember = User::factory()->create();
    $outsider = User::factory()->create(['role_id' => $memberRole->id]);

    WorkspaceMember::create([
        'workspace_id' => $board['workspaceId'],
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
        'joined_at' => now(),
    ]);

    WorkspaceMember::create([
        'workspace_id' => $board['workspaceId'],
        'user_id' => $otherMember->id,
        'role' => 'member',
        'status' => 'accepted',
        'joined_at' => now(),
    ]);

    $completedCardId = $this->withToken(Jwt::sign($owner))
        ->postJson('/api/cards', [
            'statusId' => $board['statusId'],
            'title' => 'Completed task',
        ])->assertCreated()->json('card.id');

    $otherCardId = $this->withToken(Jwt::sign($owner))
        ->postJson('/api/cards', [
            'statusId' => $board['statusId'],
            'title' => 'Other member task',
        ])->assertCreated()->json('card.id');

    Card::query()->findOrFail($board['cardId'])->update(['due_date' => now()->subDay()]);
    Card::query()->findOrFail($completedCardId)->update(['is_done' => true]);

    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$board['cardId']}/assignees", ['userId' => $member->id])
        ->assertCreated();
    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$completedCardId}/assignees", ['userId' => $member->id])
        ->assertCreated();
    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$otherCardId}/assignees", ['userId' => $otherMember->id])
        ->assertCreated();
    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$otherCardId}/assignees", ['userId' => $outsider->id])
        ->assertCreated();

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/dashboard/member')
        ->assertOk()
        ->assertJsonPath('stats.total', 2)
        ->assertJsonPath('stats.open', 1)
        ->assertJsonPath('stats.completed', 1)
        ->assertJsonPath('stats.overdue', 1)
        ->assertJsonCount(1, 'tasks')
        ->assertJsonPath('tasks.0.id', $board['cardId'])
        ->assertJsonPath('tasks.0.board.id', $board['boardId'])
        ->assertJsonPath('tasks.0.workspace.name', 'Dashboard Workspace');

    $this->withToken(Jwt::sign($outsider))
        ->getJson('/api/dashboard/member')
        ->assertOk()
        ->assertJsonPath('stats.total', 0)
        ->assertJsonCount(0, 'tasks');
});

it('shows cards a member created even when only the creator is assigned', function () {
    $owner = User::factory()->create();
    $board = provisionDashboardBoard($this, $owner);

    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);
    $otherMember = User::factory()->create(['role_id' => $memberRole->id]);

    foreach ([$member, $otherMember] as $workspaceMember) {
        WorkspaceMember::create([
            'workspace_id' => $board['workspaceId'],
            'user_id' => $workspaceMember->id,
            'role' => 'member',
            'status' => 'accepted',
            'joined_at' => now(),
        ]);
    }

    $createdCardId = $this->withToken(Jwt::sign($member))
        ->postJson('/api/cards', [
            'statusId' => $board['statusId'],
            'title' => 'Dibuat sendiri',
        ])->assertCreated()->json('card.id');

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/dashboard/member')
        ->assertOk()
        ->assertJsonPath('stats.total', 1)
        ->assertJsonPath('stats.open', 1)
        ->assertJsonCount(1, 'tasks')
        ->assertJsonPath('tasks.0.id', $createdCardId)
        ->assertJsonPath('tasks.0.title', 'Dibuat sendiri');

    $this->withToken(Jwt::sign($otherMember))
        ->getJson('/api/dashboard/member')
        ->assertOk()
        ->assertJsonPath('stats.total', 0)
        ->assertJsonCount(0, 'tasks');
});
