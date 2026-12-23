<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Doc;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

it('returns only synced workspaces of the organization with aggregates and admin/member members', function () {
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

    $superAdmin = User::factory()->create([
        'name' => 'Super Admin',
        'role_id' => $superAdminRole->id,
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Organisasi',
        'role_id' => $adminRole->id,
    ]);
    $member = User::factory()->create([
        'name' => 'Member Organisasi',
        'role_id' => $memberRole->id,
    ]);
    $invited = User::factory()->create([
        'name' => 'Invited User',
        'role_id' => $memberRole->id,
    ]);
    $viewer = User::factory()->create();

    $sprintly = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
        'gitea_repo_url' => 'https://gitea.test/agsatu/sprintly',
        'gitea_default_branch' => 'master',
    ]);

    $api = Workspace::create([
        'name' => 'API Service',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'api-service',
        'gitea_repo_url' => 'https://gitea.test/agsatu/api-service',
    ]);

    $other = Workspace::create([
        'name' => 'Other Repo',
        'owner_id' => $superAdmin->id,
        'gitea_repo_owner' => 'other-org',
        'gitea_repo_name' => 'other',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $sprintly->id,
        'user_id' => $superAdmin->id,
        'role' => 'owner',
        'status' => 'accepted',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $sprintly->id,
        'user_id' => $admin->id,
        'role' => 'admin',
        'status' => 'accepted',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $sprintly->id,
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $sprintly->id,
        'user_id' => $invited->id,
        'role' => 'member',
        'status' => 'invited',
    ]);

    $board = Board::create([
        'workspace_id' => $sprintly->id,
        'title' => 'Sprint Board',
        'color' => '#3b82f6',
    ]);

    $status = BoardStatus::create([
        'board_id' => $board->id,
        'title' => 'To Do',
        'position' => 0,
    ]);

    Card::create([
        'status_id' => $status->id,
        'title' => 'Card aktif',
        'position' => 0,
        'created_by_id' => $superAdmin->id,
        'source' => 'manual',
    ]);
    Card::create([
        'status_id' => $status->id,
        'title' => 'Card arsip',
        'position' => 1,
        'created_by_id' => $superAdmin->id,
        'source' => 'manual',
        'archived_at' => now(),
    ]);

    Doc::create([
        'workspace_id' => $sprintly->id,
        'title' => 'Panduan',
        'content' => 'Isi panduan',
        'created_by_id' => $superAdmin->id,
        'position' => 0,
    ]);

    $response = $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations/agsatu')
        ->assertOk()
        ->assertJsonPath('organization.name', 'agsatu')
        ->assertJsonPath('organization.repoCount', 2)
        ->assertJsonPath('organization.boardsCount', 1)
        ->assertJsonPath('organization.cardsCount', 1)
        ->assertJsonPath('organization.docsCount', 1)
        ->assertJsonPath('organization.membersCount', 2);

    $repoIds = collect($response->json('repos'))->pluck('id');
    expect($repoIds)->toContain($sprintly->id)->toContain($api->id);
    expect($repoIds)->not->toContain($other->id);

    $sprintlyRepo = collect($response->json('repos'))->firstWhere('id', $sprintly->id);
    expect($sprintlyRepo['boardsCount'])->toBe(1);
    expect($sprintlyRepo['cardsCount'])->toBe(1);
    expect($sprintlyRepo['docsCount'])->toBe(1);
    expect($sprintlyRepo['membersCount'])->toBe(3);

    $members = collect($response->json('members'))->pluck('id');
    expect($members)->toContain($admin->id)->toContain($member->id);
    expect($members)->not->toContain($superAdmin->id)->not->toContain($invited->id);

    // Nama organisasi pada path tidak case-sensitive.
    $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations/AGSATU')
        ->assertOk()
        ->assertJsonPath('organization.name', 'agsatu');
});

it('returns 404 for an organization without synced workspaces', function () {
    $viewer = User::factory()->create();

    $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/organizations/unknown-org')
        ->assertNotFound();
});
