<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

function configureOrgGateSetting(array $organizations = ['agsatu']): GiteaSetting
{
    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'shared-gitea-id';
    $setting->gitea_username = 'shared-gitea-user';
    $setting->gitea_oauth_access_token = 'shared-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->organizations = $organizations;
    $setting->save();

    return $setting;
}

/**
 * @param  array<int, string>  $logins
 */
function fakeOrgGateMembers(array $logins, string $organization = 'agsatu'): void
{
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);
    Http::preventStrayRequests();
    Http::fake([
        "https://gitea.test/api/v1/orgs/{$organization}/members*" => Http::response(
            collect($logins)->map(fn (string $login): array => ['login' => $login])->all(),
        ),
    ]);
}

function configureOAuthTestConfig(): void
{
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);
}

/**
 * @return array{workspace: Workspace, board: Board, card: Card, owner: User, memberRole: Role}
 */
function orgGateWorkspaceFixture(): array
{
    $memberRole = Role::factory()->default()->create();
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $owner = User::factory()->create(['role_id' => $superAdminRole->id]);

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
    ]);

    $board = Board::create([
        'workspace_id' => $workspace->id,
        'title' => 'Sprint Board',
        'color' => '#3b82f6',
    ]);

    $status = BoardStatus::create([
        'board_id' => $board->id,
        'title' => 'To Do',
        'position' => 0,
    ]);

    $card = Card::create([
        'status_id' => $status->id,
        'title' => 'Card aktif',
        'position' => 0,
        'created_by_id' => $owner->id,
        'source' => 'manual',
    ]);

    return compact('workspace', 'board', 'card', 'owner', 'memberRole');
}

it('rejects Gitea login when the account is not a member of a configured organization', function () {
    configureOAuthTestConfig();
    configureOrgGateSetting(['agsatu']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'oauth-access-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 77,
            'login' => 'outsider',
            'full_name' => 'Outsider Gitea',
            'email' => 'outsider@example.com',
        ]),
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response([
            ['login' => 'org-member'],
        ]),
    ]);

    Cache::put('gitea-oauth-state:valid-state', true, now()->addMinutes(5));

    $response = $this->get('/api/gitea/callback?code=oauth-code&state=valid-state');

    $response->assertRedirect();
    expect(urldecode((string) $response->headers->get('Location')))
        ->toContain('/auth/gitea/callback?error=')
        ->toContain('belum menjadi anggota organisasi Gitea');

    $this->assertDatabaseMissing('users', ['email' => 'outsider@example.com']);
});

it('allows Gitea login when the account is a member of a configured organization', function () {
    Role::factory()->default()->create();
    configureOAuthTestConfig();
    configureOrgGateSetting(['agsatu']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'oauth-access-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 78,
            'login' => 'org-member',
            'full_name' => 'Member Gitea',
            'email' => 'member@example.com',
        ]),
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response([
            ['login' => 'org-member'],
        ]),
    ]);

    Cache::put('gitea-oauth-state:valid-state', true, now()->addMinutes(5));

    $response = $this->get('/api/gitea/callback?code=oauth-code&state=valid-state');

    $response->assertRedirect();
    expect((string) $response->headers->get('Location'))->toContain('token=');

    $this->assertDatabaseHas('users', [
        'email' => 'member@example.com',
        'gitea_username' => 'org-member',
    ]);
});

it('blocks workspace, board, card, and auto-join access for non-members of the configured organization', function () {
    fakeOrgGateMembers(['org-member']);
    configureOrgGateSetting(['agsatu']);

    ['workspace' => $workspace, 'card' => $card, 'memberRole' => $memberRole] = orgGateWorkspaceFixture();
    $outsider = User::factory()->create([
        'role_id' => $memberRole->id,
        'gitea_username' => 'outsider',
    ]);
    $token = Jwt::sign($outsider);

    $this->withToken($token)
        ->getJson('/api/workspaces')
        ->assertForbidden()
        ->assertJsonPath(
            'error',
            fn (string $error): bool => str_contains($error, 'belum menjadi anggota organisasi Gitea'),
        );

    $this->withToken($token)
        ->getJson("/api/cards/{$card->id}")
        ->assertForbidden();

    $this->withToken($token)
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Coba kontribusi'])
        ->assertForbidden();

    $this->assertDatabaseMissing('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $outsider->id,
    ]);
});

it('allows organization members to access workspaces and auto-join when contributing', function () {
    fakeOrgGateMembers(['org-member']);
    configureOrgGateSetting(['agsatu']);

    ['workspace' => $workspace, 'card' => $card, 'memberRole' => $memberRole] = orgGateWorkspaceFixture();
    $contributor = User::factory()->create([
        'role_id' => $memberRole->id,
        'gitea_username' => 'org-member',
    ]);

    $this->withToken(Jwt::sign($contributor))
        ->getJson('/api/workspaces')
        ->assertOk();

    $this->withToken(Jwt::sign($contributor))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    $this->withToken(Jwt::sign($contributor))
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Kontribusi member'])
        ->assertCreated();

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $contributor->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);
});

it('returns 503 when organization membership cannot be verified', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);
    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response('Gitea error', 500),
    ]);
    configureOrgGateSetting(['agsatu']);

    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create([
        'role_id' => $memberRole->id,
        'gitea_username' => 'org-member',
    ]);

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/workspaces')
        ->assertStatus(503)
        ->assertJsonPath(
            'error',
            fn (string $error): bool => str_contains($error, 'Tidak dapat memverifikasi keanggotaan organisasi Gitea'),
        );
});

it('keeps the gate inactive until a superadmin configures an organization', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/workspaces')
        ->assertOk();
});

it('always allows superadmins regardless of organization membership', function () {
    fakeOrgGateMembers([]);
    configureOrgGateSetting(['agsatu']);

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create([
        'role_id' => $superAdminRole->id,
        'gitea_username' => 'superadmin-not-in-org',
    ]);

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson('/api/workspaces')
        ->assertOk();
});

it('blocks password login for non-members when an organization is configured', function () {
    fakeOrgGateMembers(['org-member']);
    configureOrgGateSetting(['agsatu']);

    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create([
        'role_id' => $memberRole->id,
        'email' => 'outsider@example.com',
        'gitea_username' => 'outsider',
    ]);

    $this->postJson('/api/auth/login', [
        'email' => 'outsider@example.com',
        'password' => 'password',
    ])->assertForbidden();
});
