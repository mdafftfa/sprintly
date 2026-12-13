<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

it('returns workspace, board, and member tables for admins', function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['workspaces.manage'],
    ]);
    $admin = User::factory()->create([
        'role_id' => $adminRole->id,
        'name' => 'Admin One',
        'email' => 'admin@example.test',
    ]);

    $workspace = Workspace::create([
        'name' => 'Repo Workspace',
        'owner_id' => $admin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $admin->id,
        'role' => 'owner',
    ]);

    $board = Board::create([
        'title' => 'Sprint 1',
        'workspace_id' => $workspace->id,
    ]);
    BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $board->id,
        'position' => 0,
    ]);

    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create([
        'role_id' => $memberRole->id,
        'name' => 'Member One',
        'email' => 'member@example.test',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $member->id,
        'role' => 'member',
    ]);

    // Admin di dalam workspace tidak boleh muncul di tabel member.
    $otherAdmin = User::factory()->create([
        'role_id' => $adminRole->id,
        'name' => 'Admin Two',
        'email' => 'admin2@example.test',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $otherAdmin->id,
        'role' => 'admin',
    ]);

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/dashboard/admin')
        ->assertOk()
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0.name', 'Repo Workspace')
        ->assertJsonPath('workspaces.0.repo', 'agsatu/sprintly')
        ->assertJsonPath('workspaces.0.boards', 1)
        ->assertJsonCount(1, 'boards')
        ->assertJsonPath('boards.0.title', 'Sprint 1')
        ->assertJsonPath('boards.0.workspaceName', 'Repo Workspace')
        ->assertJsonPath('boards.0.statuses', 1)
        ->assertJsonCount(1, 'members')
        ->assertJsonPath('members.0.name', 'Member One')
        ->assertJsonPath('members.0.email', 'member@example.test');
});

it('forbids members from the admin dashboard', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/dashboard/admin')
        ->assertForbidden();
});
