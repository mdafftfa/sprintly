<?php

namespace App\Console\Commands;

use App\Models\Card;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

#[Signature('app:send-due-reminders')]
#[Description('Kirim notifikasi pengingat tenggat untuk card yang jatuh tempo hari ini atau sudah terlambat.')]
class SendDueReminders extends Command
{
    /**
     * Satu notifikasi per user per card per hari (dedupe_key).
     */
    public function handle(NotificationService $notifications): int
    {
        $today = Carbon::today();
        $sent = 0;
        $scanned = 0;

        Card::query()
            ->whereNull('archived_at')
            ->where('is_done', false)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $today)
            ->whereHas('status.board', fn (Builder $query): Builder => $query->whereNull('archived_at'))
            ->with([
                'status.board:id,title',
                'assignees.user:id,name',
                'creator:id,name',
            ])
            ->orderBy('id')
            ->chunkById(200, function (Collection $cards) use ($notifications, $today, &$sent, &$scanned): void {
                foreach ($cards as $card) {
                    $scanned++;

                    $due = $card->due_date?->copy()?->startOfDay();

                    if ($due === null) {
                        continue;
                    }

                    $isOverdue = $due->lt($today);
                    $isToday = $due->equalTo($today);

                    if (! $isOverdue && ! $isToday) {
                        continue;
                    }

                    /** @var Collection<int, User> $recipients */
                    $recipients = $card->assignees
                        ->map(fn ($assignee): User => $assignee->user)
                        ->values();

                    // Tanpa assignee, beri tahu pembuat card agar tidak ada yang terlewat.
                    if ($recipients->isEmpty() && $card->creator !== null) {
                        $recipients = collect([$card->creator]);
                    }

                    $prefix = $isOverdue ? 'due-overdue' : 'due-soon';
                    $title = $isOverdue
                        ? "Tenggat terlewat: \"{$card->title}\""
                        : "Tenggat hari ini: \"{$card->title}\"";

                    $context = trim(sprintf(
                        '%s · %s',
                        $card->status->board->title,
                        $card->status->title,
                    ));

                    $message = $isOverdue
                        ? 'Card ini melewati tenggat ('.$due->format('d M Y')."). Segera selesaikan. {$context}"
                        : "Card ini jatuh tempo hari ini. {$context}";

                    foreach ($recipients as $recipient) {
                        $dedupeKey = sprintf('%s:%s:%s:%s', $prefix, $card->id, $recipient->id, $today->toDateString());

                        if ($notifications->createDueReminder($recipient, $card, $dedupeKey, $title, $message)) {
                            $sent++;
                        }
                    }
                }
            });

        $this->info("Pengingat tenggat diproses: {$scanned} card, {$sent} notifikasi terkirim.");

        return self::SUCCESS;
    }
}
