<?php

namespace App\Console\Commands;

use App\Exceptions\ApiException;
use App\Models\Card;
use App\Services\GiteaReviewService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Throwable;

#[Signature('app:sync-review-states {--card= : Sinkronkan satu card saja}')]
#[Description('Tarik status check/CI & review PR dari Gitea, lalu pindahkan card sesuai gate review.')]
class SyncReviewStates extends Command
{
    public function handle(GiteaReviewService $reviews): int
    {
        $cardOption = $this->option('card');
        $cardId = is_string($cardOption) && $cardOption !== '' ? $cardOption : null;

        $query = Card::query()
            ->whereNull('archived_at')
            ->whereHas('giteaLinks')
            ->when($cardId !== null, fn (Builder $builder): Builder => $builder->where('id', $cardId))
            ->when($cardId === null, function (Builder $builder): void {
                $builder->whereHas('status', function (Builder $status): void {
                    foreach (GiteaReviewService::REVIEW_STATUS_TITLES as $title) {
                        $status->orWhereRaw('LOWER(title) = ?', [$title]);
                    }
                });
            });

        $checked = 0;
        $returned = 0;
        $completed = 0;
        $failed = 0;

        $query->chunkById(50, function (Collection $cards) use ($reviews, &$checked, &$returned, &$completed, &$failed): void {
            /** @var Card $card */
            foreach ($cards as $card) {
                $checked++;

                try {
                    $before = $card->status_id;
                    $state = $reviews->syncCard($card);

                    if ($state === null) {
                        continue;
                    }

                    $after = $card->refresh()->status_id;

                    if ($after !== $before) {
                        $title = mb_strtolower((string) $card->status->title);

                        if ($title === 'in progress') {
                            $returned++;
                        } elseif ($title === 'done') {
                            $completed++;
                        }
                    }
                } catch (ApiException $exception) {
                    $failed++;
                    $this->warn("Card {$card->id}: {$exception->getMessage()}");
                } catch (Throwable $exception) {
                    $failed++;
                    $this->warn("Card {$card->id}: {$exception->getMessage()}");
                }
            }
        });

        $this->info("Sync review Gitea: {$checked} card diperiksa, {$returned} kembali ke In Progress, {$completed} naik ke Done, {$failed} gagal.");

        return self::SUCCESS;
    }
}
