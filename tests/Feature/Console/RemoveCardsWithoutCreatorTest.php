<?php

use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;

/**
 * @return array{workspace: Workspace, board: Board, status: BoardStatus}
 */
function makeNoCreatorBoard(User $owner, string $name): array
{
    $workspace = Workspace::create([
        'name' => $name,
        'owner_id' => $owner->id,
    ]);

    $board = Board::create([
        'title' => "Board {$name}",
        'workspace_id' => $workspace->id,
    ]);

    $status = BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $board->id,
        'position' => 0,
    ]);

    return compact('workspace', 'board', 'status');
}

function makeNoCreatorCard(
    User $owner,
    BoardStatus $status,
    string $title,
    ?string $source = 'manual',
    ?User $creator = null,
): Card {
    return Card::create([
        'title' => $title,
        'status_id' => $status->id,
        'position' => 0,
        'source' => $source ?? 'manual',
        'created_by_id' => $creator?->id,
    ]);
}

beforeEach(function () {
    $this->owner = User::factory()->create(['name' => 'Owner']);
});

it('archives manual cards without creator and leaves gitea cards alone', function () {
    ['status' => $status] = makeNoCreatorBoard($this->owner, 'Repo A');

    $legacy = makeNoCreatorCard($this->owner, $status, 'Card legacy');
    $gitea = makeNoCreatorCard($this->owner, $status, 'Issue Gitea', 'gitea');
    $owned = makeNoCreatorCard($this->owner, $status, 'Card normal', 'manual', $this->owner);

    $this->artisan('app:remove-cards-without-creator')->assertSuccessful();

    expect($legacy->refresh()->archived_at)->not->toBeNull()
        ->and($gitea->refresh()->archived_at)->toBeNull()
        ->and($owned->refresh()->archived_at)->toBeNull()
        ->and(ActivityLog::query()->where('card_id', $legacy->id)->where('action', 'card_archived')->count())->toBe(1);
});

it('deletes permanently with --permanent', function () {
    ['status' => $status] = makeNoCreatorBoard($this->owner, 'Repo B');

    $legacy = makeNoCreatorCard($this->owner, $status, 'Card legacy');
    $owned = makeNoCreatorCard($this->owner, $status, 'Card normal', 'manual', $this->owner);

    $this->artisan('app:remove-cards-without-creator', ['--permanent' => true])
        ->assertSuccessful();

    expect(Card::query()->find($legacy->id))->toBeNull()
        ->and(Card::query()->find($owned->id))->not->toBeNull();
});

it('includes gitea cards only with --include-gitea', function () {
    ['status' => $status] = makeNoCreatorBoard($this->owner, 'Repo C');

    $gitea = makeNoCreatorCard($this->owner, $status, 'Issue Gitea', 'gitea');

    $this->artisan('app:remove-cards-without-creator', [
        '--permanent' => true,
        '--include-gitea' => true,
    ])->assertSuccessful();

    expect(Card::query()->find($gitea->id))->toBeNull();
});

it('scopes by board and does nothing in dry-run', function () {
    ['status' => $statusA] = makeNoCreatorBoard($this->owner, 'Repo D');
    ['board' => $boardB, 'status' => $statusB] = makeNoCreatorBoard($this->owner, 'Repo E');

    $cardA = makeNoCreatorCard($this->owner, $statusA, 'Card A');
    $cardB = makeNoCreatorCard($this->owner, $statusB, 'Card B');

    $this->artisan('app:remove-cards-without-creator', [
        '--board' => $boardB->id,
        '--dry-run' => true,
    ])->assertSuccessful();

    expect($cardA->refresh()->archived_at)->toBeNull()
        ->and($cardB->refresh()->archived_at)->toBeNull();

    $this->artisan('app:remove-cards-without-creator', [
        '--board' => $boardB->id,
    ])->assertSuccessful();

    expect($cardA->refresh()->archived_at)->toBeNull()
        ->and($cardB->refresh()->archived_at)->not->toBeNull();
});
