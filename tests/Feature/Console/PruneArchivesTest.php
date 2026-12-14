<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * @return array{workspace: Workspace, board: Board, status: BoardStatus}
 */
function makePruneBoard(User $owner, string $name): array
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

function makePruneCard(User $owner, BoardStatus $status, string $title): Card
{
    return Card::create([
        'title' => $title,
        'status_id' => $status->id,
        'position' => 0,
        'created_by_id' => $owner->id,
        'source' => 'manual',
    ]);
}

function archiveAt(Card|Board $model, ?CarbonInterface $at): void
{
    $model->forceFill(['archived_at' => $at])->save();
}

beforeEach(function () {
    Carbon::setTestNow('2026-12-14 03:30:00');
    $this->owner = User::factory()->create(['name' => 'Owner']);
});

it('prunes archived cards and boards older than the retention window', function () {
    ['board' => $board, 'status' => $status] = makePruneBoard($this->owner, 'Repo A');

    $oldCard = makePruneCard($this->owner, $status, 'Card lama');
    $recentCard = makePruneCard($this->owner, $status, 'Card baru diarsipkan');
    $activeCard = makePruneCard($this->owner, $status, 'Card aktif');

    archiveAt($oldCard, now()->subDays(100));
    archiveAt($recentCard, now()->subDays(10));

    ['board' => $oldBoard, 'status' => $oldStatus] = makePruneBoard($this->owner, 'Repo B');
    $cardInOldBoard = makePruneCard($this->owner, $oldStatus, 'Card di board lama');
    archiveAt($oldBoard, now()->subDays(100));

    $this->artisan('app:prune-archives')->assertSuccessful();

    expect(Card::query()->find($oldCard->id))->toBeNull()
        ->and(Card::query()->find($recentCard->id))->not->toBeNull()
        ->and(Card::query()->find($activeCard->id))->not->toBeNull()
        ->and(Board::query()->find($oldBoard->id))->toBeNull()
        ->and(Card::query()->find($cardInOldBoard->id))->toBeNull()
        ->and(Board::query()->find($board->id))->not->toBeNull();
});

it('deletes nothing when using --dry-run', function () {
    ['status' => $status] = makePruneBoard($this->owner, 'Repo Kering');

    $oldCard = makePruneCard($this->owner, $status, 'Card lama');
    archiveAt($oldCard, now()->subDays(120));

    $this->artisan('app:prune-archives', ['--dry-run' => true])->assertSuccessful();

    expect(Card::query()->find($oldCard->id))->not->toBeNull();
});

it('accepts a custom retention window', function () {
    ['status' => $status] = makePruneBoard($this->owner, 'Repo Khusus');

    $card40 = makePruneCard($this->owner, $status, 'Arsip 40 hari');
    $card20 = makePruneCard($this->owner, $status, 'Arsip 20 hari');

    archiveAt($card40, now()->subDays(40));
    archiveAt($card20, now()->subDays(20));

    $this->artisan('app:prune-archives', ['--days' => 30])->assertSuccessful();

    expect(Card::query()->find($card40->id))->toBeNull()
        ->and(Card::query()->find($card20->id))->not->toBeNull();
});
