<?php

use App\Models\Board;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

it('lists organizations with repo counts, members and recent activity for admins', function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => ['workspaces.manage'],
    ]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);
    $owner = User::factory()->create(['name' => 'Owner Org']);
    $member = User::factory()->create(['name' => 'Member Org']);

    $workspace = Workspace::create([
        'name' => 'Sprintly Repo',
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

    $this->withToken(Jwt::sign($admin));

    $boardId = $this->postJson('/api/boards', [
        'workspaceId' => $workspace->id,
        'title' => 'Board Org',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;

    $this->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'Card Org',
    ])->assertCreated();

    $response = $this->getJson('/api/dashboard/admin')
        ->assertOk()
        ->assertJsonPath('organizations.0.name', 'agsatu')
        ->assertJsonPath('organizations.0.repoCount', 1)
        ->assertJsonPath('activities.0.action', 'card_created')
        ->assertJsonPath('activities.0.card.title', 'Card Org');

    $memberIds = collect($response->json('organizations.0.members'))->pluck('id');
    expect($memberIds)->toContain($owner->id)->toContain($member->id);
});

it('includes recent activity in the member dashboard', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);
    $owner = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Member Workspace',
        'owner_id' => $owner->id,
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $this->withToken(Jwt::sign($member));
    $boardId = $this->postJson('/api/boards', [
        'workspaceId' => $workspace->id,
        'title' => 'Member Board',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;

    $this->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'Member card',
    ])->assertCreated();

    $this->getJson('/api/dashboard/member')
        ->assertOk()
        ->assertJsonPath('activities.0.action', 'card_created')
        ->assertJsonPath('activities.0.card.title', 'Member card');
});
