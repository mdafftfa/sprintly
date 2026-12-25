<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

function makeDueReminderBoard(User $owner): array
{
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

    $status = BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $board->id,
        'position' => 0,
    ]);

    return compact('workspace', 'board', 'status');
}

it('sends one reminder per user per day for cards due today', function () {
    Carbon::setTestNow('2026-12-14 08:00:00');

    $owner = User::factory()->create(['name' => 'Owner']);
    $assignee = User::factory()->create(['name' => 'Pengerja']);
    ['status' => $status] = makeDueReminderBoard($owner);

    $card = Card::create([
        'title' => 'Rilis fitur',
        'status_id' => $status->id,
        'position' => 0,
        'due_date' => now()->startOfDay(),
        'created_by_id' => $owner->id,
        'source' => 'manual',
        'creator_role' => 'owner',
    ]);

    CardAssignee::create(['card_id' => $card->id, 'user_id' => $assignee->id]);

    $this->artisan('app:send-due-reminders')->assertSuccessful();

    expect(DB::table('notifications')->where('user_id', $assignee->id)->where('type', 'due_reminder')->count())->toBe(1);

    // Dijalankan ulang di hari yang sama: tidak boleh dobel.
    $this->artisan('app:send-due-reminders')->assertSuccessful();
    expect(DB::table('notifications')->where('user_id', $assignee->id)->where('type', 'due_reminder')->count())->toBe(1);
});

it('sends an overdue reminder and notifies the creator when there is no assignee', function () {
    Carbon::setTestNow('2026-12-14 08:00:00');

    $owner = User::factory()->create(['name' => 'Owner']);
    ['status' => $status] = makeDueReminderBoard($owner);

    $card = Card::create([
        'title' => 'Tugas telat',
        'status_id' => $status->id,
        'position' => 0,
        'due_date' => now()->subDays(2)->startOfDay(),
        'created_by_id' => $owner->id,
        'source' => 'manual',
        'creator_role' => 'owner',
    ]);

    $this->artisan('app:send-due-reminders')->assertSuccessful();

    $notification = DB::table('notifications')->where('user_id', $owner->id)->where('type', 'due_reminder')->first();

    expect($notification)->not->toBeNull()
        ->and($notification->title)->toContain('Tenggat terlewat')
        ->and($notification->url)->toBe("/card/{$card->id}");
});

it('ignores cards that are done, archived, or not due yet', function () {
    Carbon::setTestNow('2026-12-14 08:00:00');

    $owner = User::factory()->create();
    ['status' => $status] = makeDueReminderBoard($owner);

    $makeCard = function (array $attributes) use ($status, $owner): Card {
        return Card::create(array_merge([
            'status_id' => $status->id,
            'position' => 0,
            'created_by_id' => $owner->id,
            'source' => 'manual',
            'creator_role' => 'owner',
        ], $attributes));
    };

    $makeCard(['title' => 'Sudah selesai', 'due_date' => now()->startOfDay(), 'is_done' => true]);
    $makeCard(['title' => 'Diarsipkan', 'due_date' => now()->startOfDay(), 'archived_at' => now()]);
    $makeCard(['title' => 'Masih lama', 'due_date' => now()->addDays(5)->startOfDay()]);
    $makeCard(['title' => 'Tanpa tenggat']);

    $this->artisan('app:send-due-reminders')->assertSuccessful();

    expect(DB::table('notifications')->where('type', 'due_reminder')->count())->toBe(0);
});
