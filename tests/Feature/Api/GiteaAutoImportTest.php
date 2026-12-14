<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\GiteaLink;
use App\Models\User;
use App\Models\Workspace;

it('auto-creates a To Do card when a Gitea issue is opened', function () {
    $owner = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $board = Board::create([
        'title' => 'Sprint 1 - sprintly',
        'workspace_id' => $workspace->id,
    ]);
    $todo = $board->statuses()->create(['title' => 'To Do', 'position' => 0]);
    $board->statuses()->create(['title' => 'In Progress', 'position' => 1]);

    $payload = [
        'action' => 'opened',
        'issue' => [
            'number' => 42,
            'title' => 'Perbaiki login',
            'body' => 'Login gagal di Safari',
            'state' => 'open',
        ],
        'repository' => [
            'name' => 'sprintly',
            'owner' => ['login' => 'agsatu'],
        ],
        'sender' => ['login' => 'alice'],
    ];

    $this->postJson('/api/gitea/webhook', $payload)->assertOk();

    $card = Card::query()->where('title', 'Perbaiki login')->first();
    expect($card)->not->toBeNull()
        ->and($card->status_id)->toBe($todo->id)
        ->and($card->source)->toBe('gitea')
        ->and($card->created_by_id)->toBeNull();

    $this->assertDatabaseHas('gitea_links', [
        'card_id' => $card->id,
        'gitea_issue_id' => 42,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    // Kirim ulang: tidak boleh membuat duplikat.
    $this->postJson('/api/gitea/webhook', $payload)->assertOk();
    expect(Card::query()->where('title', 'Perbaiki login')->count())->toBe(1)
        ->and(GiteaLink::query()->where('gitea_issue_id', 42)->count())->toBe(1);
});

it('does not auto-create cards for non-opened issue events', function () {
    $owner = User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'sprintly',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $board = Board::create([
        'title' => 'Sprint 1 - sprintly',
        'workspace_id' => $workspace->id,
    ]);
    $board->statuses()->create(['title' => 'To Do', 'position' => 0]);

    $this->postJson('/api/gitea/webhook', [
        'action' => 'edited',
        'issue' => ['number' => 7, 'title' => 'Edit saja', 'state' => 'open'],
        'repository' => ['name' => 'sprintly', 'owner' => ['login' => 'agsatu']],
    ])->assertOk();

    expect(Card::query()->count())->toBe(0);
});
