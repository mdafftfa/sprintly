<?php

use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

it('creates the four default statuses whenever a board is created', function () {
    $role = Role::factory()->default()->create();
    $user = User::factory()->create(['role_id' => $role->id]);

    $workspace = Workspace::create([
        'name' => 'Team Workspace',
        'owner_id' => $user->id,
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $user->id,
        'role' => 'owner',
    ]);

    $token = Jwt::sign($user);

    $boardId = $this->withToken($token)
        ->postJson('/api/boards', [
            'workspaceId' => $workspace->id,
            'title' => 'Sprint 1',
        ])
        ->assertCreated()
        ->json('board.id');

    $this->withToken($token)
        ->getJson("/api/boards/{$boardId}")
        ->assertOk()
        ->assertJsonCount(4, 'board.statuses')
        ->assertJsonPath('board.statuses.0.title', 'To Do')
        ->assertJsonPath('board.statuses.1.title', 'In Progress')
        ->assertJsonPath('board.statuses.2.title', 'Review / Testing')
        ->assertJsonPath('board.statuses.3.title', 'Done')
        ->assertJsonPath('board.statuses.0.position', 0)
        ->assertJsonPath('board.statuses.3.position', 3);
});
