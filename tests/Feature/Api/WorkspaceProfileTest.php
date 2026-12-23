<?php

use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;

it('returns a workspace profile with repo stats and members', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/repos/agsatu/sprintly' => Http::response([
            'name' => 'sprintly',
            'full_name' => 'agsatu/sprintly',
            'private' => true,
            'stars_count' => 12,
            'forks_count' => 3,
            'open_issues_count' => 4,
            'watchers_count' => 5,
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $owner = User::factory()->create(['name' => 'Owner Repo']);
    $member = User::factory()->create(['name' => 'Member Repo']);
    $viewer = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
        'gitea_repo_url' => 'https://gitea.test/agsatu/sprintly',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    $response = $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/workspaces/{$workspace->id}/profile")
        ->assertOk()
        ->assertJsonPath('workspace.name', 'Sprintly')
        ->assertJsonPath('workspace.organization', 'agsatu')
        ->assertJsonPath('workspace.organizationRepoCount', 1)
        ->assertJsonPath('workspace.repo.stars', 12)
        ->assertJsonPath('workspace.repo.forks', 3)
        ->assertJsonPath('workspace.repo.openIssues', 4)
        ->assertJsonPath('workspace.repo.watchers', 5)
        ->assertJsonPath('workspace.membersCount', 2)
        ->assertJsonPath('members.0.id', $owner->id)
        ->assertJsonPath('members.0.role', 'owner');

    $memberIds = collect($response->json('members'))->pluck('id');
    expect($memberIds)->toContain($member->id);

    Http::assertSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/api/v1/repos/agsatu/sprintly',
    ));
});

it('lists organizations with repo counts and members', function () {
    $owner = User::factory()->create(['name' => 'Owner Org']);
    $member = User::factory()->create(['name' => 'Member Org']);
    $viewer = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    $response = $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations')
        ->assertOk()
        ->assertJsonPath('organizations.0.name', 'agsatu')
        ->assertJsonPath('organizations.0.repoCount', 1);

    $memberIds = collect($response->json('organizations.0.members'))->pluck('id');
    expect($memberIds)->toContain($owner->id)->toContain($member->id);
});

it('lists only gitea organization members that have a sprintly account', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response([
            [
                'id' => 101,
                'login' => 'owner-gitea',
                'full_name' => 'Owner Gitea',
                'email' => 'owner@agsatu.net',
                'avatar_url' => 'https://gitea.test/owner.png',
            ],
            [
                'id' => 102,
                'login' => 'member',
                'full_name' => 'Member Gitea',
                'email' => 'member@agsatu.net',
            ],
            [
                'id' => 105,
                'login' => 'admin',
                'full_name' => 'Admin Gitea',
                'email' => 'admin@agsatu.net',
            ],
            [
                'id' => 103,
                'login' => 'outsider',
                'full_name' => 'Outsider Gitea',
                'email' => null,
            ],
            [
                'id' => 104,
                'login' => 'daffa-gitea',
                'full_name' => 'Daffa Gitea',
                'email' => 'daffa@agsatu.net',
            ],
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => [],
    ]);
    $memberRole = Role::factory()->default()->create();

    $owner = User::factory()->create([
        'name' => 'Owner Lokal',
        'email' => 'owner@agsatu.net',
        'gitea_username' => 'owner-gitea',
        'role_id' => $superAdminRole->id,
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Lokal',
        'email' => 'admin@agsatu.net',
        'gitea_username' => 'admin',
        'role_id' => $adminRole->id,
    ]);
    $member = User::factory()->create([
        'name' => 'Member Lokal',
        'email' => 'member@agsatu.net',
        'gitea_username' => 'member',
        'role_id' => $memberRole->id,
    ]);
    $byEmail = User::factory()->create([
        'name' => 'Daffa Lokal',
        'email' => 'daffa@agsatu.net',
        'gitea_username' => null,
        'role_id' => $memberRole->id,
    ]);
    $localOnly = User::factory()->create([
        'name' => 'Lokal Tanpa Gitea',
        'role_id' => $memberRole->id,
    ]);
    $viewer = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $localOnly->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    $response = $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations')
        ->assertOk()
        ->assertJsonPath('organizations.0.name', 'agsatu');

    $members = collect($response->json('organizations.0.members'));
    $memberIds = $members->pluck('id');

    expect($memberIds)
        ->toContain($admin->id)
        ->toContain($member->id)
        ->toContain($byEmail->id);

    expect($memberIds)
        ->not->toContain($owner->id)
        ->not->toContain('gitea:outsider')
        ->not->toContain($localOnly->id);

    expect($members->firstWhere('id', $admin->id)['name'])->toBe('Admin Lokal');
    expect($members->firstWhere('id', $member->id)['name'])->toBe('Member Lokal');
    expect($members->firstWhere('id', $byEmail->id)['name'])->toBe('Daffa Lokal');
    expect($members)->toHaveCount(3);
});

it('falls back to admin and member workspace members when gitea organization members cannot be read', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/orgs/agsatu/members*' => Http::response('Gagal', 500),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'label' => 'Super Admin',
        'permissions' => ['*'],
    ]);
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => [],
    ]);
    $memberRole = Role::factory()->default()->create();

    $owner = User::factory()->create([
        'name' => 'Owner Lokal',
        'role_id' => $superAdminRole->id,
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Lokal',
        'role_id' => $adminRole->id,
    ]);
    $member = User::factory()->create([
        'name' => 'Member Lokal',
        'role_id' => $memberRole->id,
    ]);
    $viewer = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $admin->id,
        'role' => 'admin',
        'status' => 'accepted',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    $response = $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations')
        ->assertOk();

    $members = collect($response->json('organizations.0.members'));

    expect($members->pluck('id'))->toContain($admin->id)->toContain($member->id);
    expect($members->pluck('id'))->not->toContain($owner->id);
    expect($members)->toHaveCount(2);
});
