<?php

use App\Models\GiteaSetting;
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
