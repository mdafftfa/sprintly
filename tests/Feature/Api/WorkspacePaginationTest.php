<?php

use App\Models\Board;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;

it('paginates workspaces with ten items per page', function () {
    $user = User::factory()->create(['email' => 'pagination@example.com']);

    foreach (range(1, 12) as $index) {
        Workspace::create([
            'name' => sprintf('Workspace %02d', $index),
            'owner_id' => $user->id,
        ]);
    }

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces')
        ->assertOk()
        ->assertJsonCount(10, 'workspaces')
        ->assertJsonPath('meta.currentPage', 1)
        ->assertJsonPath('meta.lastPage', 2)
        ->assertJsonPath('meta.perPage', 10)
        ->assertJsonPath('meta.total', 12)
        ->assertJsonPath('meta.totalAll', 12)
        ->assertJsonPath('workspaces.0.name', 'Workspace 01');

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces?page=2')
        ->assertOk()
        ->assertJsonCount(2, 'workspaces')
        ->assertJsonPath('meta.currentPage', 2)
        ->assertJsonPath('workspaces.0.name', 'Workspace 11');
});

it('filters workspaces by search, organization, year, and month', function () {
    $user = User::factory()->create(['email' => 'filter@example.com']);

    $alpha = Workspace::create([
        'name' => 'Repo Satu',
        'owner_id' => $user->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'repo-satu',
        'gitea_repo_created_at' => '2026-03-15 10:00:00',
    ]);
    Board::create(['title' => 'Sprint Alpha', 'workspace_id' => $alpha->id]);
    Board::create([
        'title' => 'Arsip Lama',
        'workspace_id' => $alpha->id,
        'archived_at' => now(),
    ]);

    $beta = Workspace::create([
        'name' => 'Repo Dua',
        'owner_id' => $user->id,
        'gitea_repo_owner' => 'yakuza',
        'gitea_repo_name' => 'repo-dua',
        'gitea_repo_created_at' => '2025-11-20 10:00:00',
    ]);
    Board::create(['title' => 'Sprint Beta', 'workspace_id' => $beta->id]);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces?search=Alpha')
        ->assertOk()
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0.id', $alpha->id)
        ->assertJsonPath('workspaces.0.matchedBoardsOnly', true)
        ->assertJsonCount(1, 'workspaces.0.boards')
        ->assertJsonPath('workspaces.0.boards.0.title', 'Sprint Alpha');

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces?organization=agsatu')
        ->assertOk()
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0.id', $alpha->id)
        ->assertJsonCount(1, 'workspaces.0.boards')
        ->assertJsonPath('workspaces.0._count.boards', 1)
        ->assertJsonPath('workspaces.0._count.archivedBoards', 1);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces?organization=yakuza')
        ->assertOk()
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0.id', $beta->id);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces?year=2026&month=3')
        ->assertOk()
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0.id', $alpha->id);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/workspaces')
        ->assertOk()
        ->assertJsonPath('filters.organizations', ['agsatu', 'yakuza'])
        ->assertJsonPath('filters.years', ['2026', '2025']);
});
