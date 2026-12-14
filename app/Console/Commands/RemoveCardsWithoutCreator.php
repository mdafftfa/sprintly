<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\Card;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

#[Signature('app:remove-cards-without-creator {--board= : Batasi ke ID board} {--permanent : Hapus permanen (default: arsipkan)} {--include-gitea : Ikutkan card hasil auto-import Gitea} {--dry-run : Tampilkan tanpa mengubah data}')]
#[Description('Arsipkan atau hapus card yang tidak memiliki pembuat (created_by_id kosong).')]
class RemoveCardsWithoutCreator extends Command
{
    public function handle(): int
    {
        $boardOption = $this->option('board');
        $boardId = is_string($boardOption) && $boardOption !== '' ? $boardOption : null;
        $permanent = (bool) $this->option('permanent');
        $includeGitea = (bool) $this->option('include-gitea');
        $dryRun = (bool) $this->option('dry-run');

        $query = Card::query()
            ->whereNull('created_by_id')
            ->when(! $includeGitea, fn (Builder $builder): Builder => $builder->where('source', '!=', 'gitea'))
            ->when(! $permanent, fn (Builder $builder): Builder => $builder->whereNull('archived_at'))
            ->when($boardId !== null, function (Builder $builder) use ($boardId): void {
                $builder->whereHas(
                    'status',
                    fn (Builder $status): Builder => $status->where('board_id', $boardId),
                );
            });

        $total = (clone $query)->count();
        $preview = (clone $query)
            ->orderBy('id')
            ->limit(10)
            ->get(['id', 'title', 'source']);

        if ($dryRun) {
            $this->info(sprintf(
                '[dry-run] %d card tanpa pembuat akan %s%s.',
                $total,
                $permanent ? 'dihapus permanen' : 'diarsipkan',
                $boardId !== null ? " di board {$boardId}" : '',
            ));

            foreach ($preview as $card) {
                $this->line(" - [{$card->source}] {$card->title} ({$card->id})");
            }

            return self::SUCCESS;
        }

        $removed = 0;

        $query->chunkById(200, function (Collection $cards) use ($permanent, &$removed): void {
            /** @var Card $card */
            foreach ($cards as $card) {
                if ($permanent) {
                    $card->delete();
                } else {
                    $card->update(['archived_at' => now()]);

                    ActivityLog::create([
                        'card_id' => $card->id,
                        'user_id' => null,
                        'action' => 'card_archived',
                        'metadata' => [
                            'title' => $card->title,
                            'reason' => 'no_creator',
                        ],
                    ]);
                }

                $removed++;
            }
        });

        $this->info(sprintf(
            '%d card tanpa pembuat berhasil %s%s.',
            $removed,
            $permanent ? 'dihapus permanen' : 'diarsipkan',
            $boardId !== null ? " dari board {$boardId}" : '',
        ));

        return self::SUCCESS;
    }
}
