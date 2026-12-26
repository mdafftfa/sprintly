<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

/**
 * @return array{workspaceId: string, boardId: string, statuses: array<string, string>, cardId: string}
 */
function provisionAssigneeCard($test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create([
        'name' => 'Assignee WS',
        'owner_id' => $owner->id,
    ]);
    $workspaceId = $workspace->id;

    WorkspaceMember::create([
        'workspace_id' => $workspaceId,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspaceId,
        'title' => 'Assignee Board',
    ])->assertCreated()->json('board.id');

    /** @var array<string, string> $statuses */
    $statuses = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->pluck('id', 'title')->all();

    $cardId = $test->postJson('/api/cards', [
        'statusId' => $statuses['To Do'],
        'title' => 'Fitur',
    ])->assertCreated()->json('card.id');

    return [
        'workspaceId' => $workspaceId,
        'boardId' => $boardId,
        'statuses' => $statuses,
        'cardId' => $cardId,
    ];
}

beforeEach(function () {
    $this->owner = User::factory()->create(['name' => 'Pembuat Card']);
});

it('lets only the card creator add assignees', function () {
    ['cardId' => $cardId] = provisionAssigneeCard($this, $this->owner);

    $target = User::factory()->create(['name' => 'Target Assignee']);
    $intruder = User::factory()->create(['name' => 'Bukan Pembuat']);

    $this->withToken(Jwt::sign($intruder))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertStatus(403);

    $this->assertDatabaseMissing('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $target->id,
    ]);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    $this->assertDatabaseHas('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $target->id,
    ]);
});

it('prevents the creator from removing themselves but allows removing others', function () {
    ['cardId' => $cardId] = provisionAssigneeCard($this, $this->owner);

    $target = User::factory()->create(['name' => 'Target Assignee']);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    // Pembuat tidak boleh menghapus dirinya sendiri sebagai assignee.
    $this->withToken(Jwt::sign($this->owner))
        ->deleteJson("/api/cards/{$cardId}/assignees/{$this->owner->id}")
        ->assertStatus(403);

    $this->assertDatabaseHas('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $this->owner->id,
    ]);

    // Pembuat tetap boleh menghapus assignee lain.
    $this->withToken(Jwt::sign($this->owner))
        ->deleteJson("/api/cards/{$cardId}/assignees/{$target->id}")
        ->assertNoContent();

    $this->assertDatabaseMissing('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $target->id,
    ]);
});

it('forbids non-creators from removing assignees', function () {
    ['cardId' => $cardId] = provisionAssigneeCard($this, $this->owner);

    $target = User::factory()->create(['name' => 'Target Assignee']);
    $intruder = User::factory()->create(['name' => 'Bukan Pembuat']);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    $this->withToken(Jwt::sign($intruder))
        ->deleteJson("/api/cards/{$cardId}/assignees/{$target->id}")
        ->assertStatus(403);

    $this->assertDatabaseHas('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $target->id,
    ]);
});

it('treats adding the same assignee twice as idempotent', function () {
    ['cardId' => $cardId] = provisionAssigneeCard($this, $this->owner);

    $target = User::factory()->create(['name' => 'Target Assignee']);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    expect(
        CardAssignee::query()
            ->where('card_id', $cardId)
            ->where('user_id', $target->id)
            ->count(),
    )->toBe(1);
});

it('lets workspace admins manage assignees on cards without a creator', function () {
    ['cardId' => $cardId] = provisionAssigneeCard($this, $this->owner);

    // Simulasikan card hasil impor Gitea yang tidak punya pembuat.
    Card::query()->findOrFail($cardId)->update(['created_by_id' => null]);

    $target = User::factory()->create(['name' => 'Target Assignee']);
    $member = User::factory()->create(['name' => 'Member Biasa']);

    // Owner workspace (admin) boleh menambah assignee.
    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $target->id])
        ->assertCreated();

    // Member biasa tetap tidak boleh menghapus assignee.
    $this->withToken(Jwt::sign($member))
        ->deleteJson("/api/cards/{$cardId}/assignees/{$target->id}")
        ->assertStatus(403);

    $this->assertDatabaseHas('card_assignees', [
        'card_id' => $cardId,
        'user_id' => $target->id,
    ]);
});
