<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\GiteaLink;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

/**
 * @return array{workspaceId: string, boardId: string, statuses: array<string, string>}
 */
function provisionWorkflowBoard($test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create([
        'name' => 'Workflow WS',
        'owner_id' => $owner->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspace->id,
        'title' => 'Workflow Board',
    ])->assertCreated()->json('board.id');

    /** @var array<string, string> $statuses */
    $statuses = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->pluck('id', 'title')->all();

    return [
        'workspaceId' => $workspace->id,
        'boardId' => $boardId,
        'statuses' => $statuses,
    ];
}

/**
 * @param  array<string, string>  $statuses
 */
function createWorkflowCard($test, array $statuses, string $title = 'Card'): string
{
    return $test->postJson('/api/cards', [
        'statusId' => $statuses['To Do'],
        'title' => $title,
    ])->assertCreated()->json('card.id');
}

beforeEach(function () {
    $this->owner = User::factory()->create(['name' => 'Workflow Owner']);
});

it('only allows new cards to be created in To Do', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson('/api/cards', [
            'statusId' => $statuses['In Progress'],
            'title' => 'Tidak boleh',
        ])
        ->assertStatus(422);

    $cardId = $this->withToken(Jwt::sign($this->owner))
        ->postJson('/api/cards', [
            'statusId' => $statuses['To Do'],
            'title' => 'Boleh',
        ])
        ->assertCreated()
        ->json('card.id');

    $this->assertDatabaseHas('cards', [
        'id' => $cardId,
        'status_id' => $statuses['To Do'],
    ]);
});

it('requires a checklist before moving from To Do to In Progress', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertStatus(422)
        ->assertJsonPath(
            'error',
            fn (string $error): bool => str_contains($error, 'minimal 1 checklist'),
        );

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Siapkan implementasi'])
        ->assertCreated();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();

    $this->assertDatabaseHas('cards', [
        'id' => $cardId,
        'status_id' => $statuses['In Progress'],
    ]);
});

it('requires a linked commit or Gitea PR before entering Review / Testing', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $itemId = $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Implementasi'])
        ->assertCreated()
        ->json('item.id');

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertStatus(422)
        ->assertJsonPath(
            'error',
            fn (string $error): bool => str_contains($error, 'Tautkan minimal 1 checklist'),
        );

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
            'sha' => 'abc1234def567890',
            'message' => 'feat: implementasi',
            'author' => 'Owner',
            'branch' => 'main',
        ])
        ->assertCreated();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();

    $this->assertDatabaseHas('cards', [
        'id' => $cardId,
        'status_id' => $statuses['Review / Testing'],
    ]);
});

it('allows entering Review / Testing when the card is linked to a Gitea PR or issue', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Implementasi'])
        ->assertCreated();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();

    GiteaLink::create([
        'card_id' => $cardId,
        'gitea_issue_id' => 42,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
        'gitea_issue_title' => 'PR fitur',
        'gitea_issue_state' => 'open',
        'last_synced_at' => now(),
    ]);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();
});

it('does not allow jumping from To Do straight into Review / Testing without a link', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertStatus(422);
});

it('derives is_done from the target status when statusId is provided', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Implementasi'])
        ->assertCreated();

    // isDone=true tidak boleh menandai selesai saat status tujuan bukan Done.
    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", [
            'statusId' => $statuses['In Progress'],
            'isDone' => true,
        ])
        ->assertOk()
        ->assertJsonPath('card.isDone', false);

    $card = Card::query()->findOrFail($cardId);
    expect($card->is_done)->toBeFalse();
    expect($card->completed_at)->toBeNull();

    // Pembuat card otomatis assignee, jadi bisa menyetujui agar gate Done lolos.
    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk();

    // isDone=false tidak boleh membuat status Done berakhir sebagai belum selesai.
    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", [
            'statusId' => $statuses['Done'],
            'isDone' => false,
        ])
        ->assertOk()
        ->assertJsonPath('card.isDone', true);

    $card->refresh();
    expect($card->status_id)->toBe($statuses['Done']);
    expect($card->is_done)->toBeTrue();
    expect($card->completed_at)->not->toBeNull();
});

it('rejects moving a card to a status from another board', function () {
    ['statuses' => $statusesA] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statusesA);

    // Board kedua beserta statusnya sendiri, tetap milik owner yang sama.
    ['statuses' => $statusesB] = provisionWorkflowBoard($this, $this->owner);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statusesB['To Do']])
        ->assertStatus(422);

    $this->assertDatabaseHas('cards', [
        'id' => $cardId,
        'status_id' => $statusesA['To Do'],
    ]);
});

it('rejects moving a card to a non-existent status', function () {
    ['statuses' => $statuses] = provisionWorkflowBoard($this, $this->owner);
    $cardId = createWorkflowCard($this, $statuses);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => 'c'.str_repeat('0', 24)])
        ->assertStatus(422);

    $this->assertDatabaseHas('cards', [
        'id' => $cardId,
        'status_id' => $statuses['To Do'],
    ]);
});
