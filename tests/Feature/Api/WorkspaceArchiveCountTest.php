<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;

it('exposes archived board and card counts on the workspace list', function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['workspaces.manage'],
    ]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $workspace = Workspace::create([
        'name' => 'Repo Workspace',
        'owner_id' => $admin->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $activeBoard = Board::create([
        'title' => 'Active Board',
        'workspace_id' => $workspace->id,
    ]);
    $activeStatus = BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $activeBoard->id,
        'position' => 0,
    ]);

    Card::create([
        'title' => 'Arsip 1',
        'status_id' => $activeStatus->id,
        'archived_at' => now(),
    ]);
    Card::create([
        'title' => 'Arsip 2',
        'status_id' => $activeStatus->id,
        'archived_at' => now(),
    ]);
    Card::create([
        'title' => 'Aktif',
        'status_id' => $activeStatus->id,
    ]);

    Board::create([
        'title' => 'Board Arsip',
        'workspace_id' => $workspace->id,
        'archived_at' => now(),
    ]);

    $this->withToken(Jwt::sign($admin))
        ->getJson('/api/workspaces')
        ->assertOk()
        ->assertJsonPath('workspaces.0._count.archivedBoards', 1)
        ->assertJsonPath('workspaces.0._count.archivedCards', 2);
});
