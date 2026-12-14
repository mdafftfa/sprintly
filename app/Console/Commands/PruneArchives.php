<?php

namespace App\Console\Commands;

use App\Models\Board;
use App\Models\Card;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

#[Signature('app:prune-archives {--days= : Retensi arsip dalam hari (default: config taskmanager.archive_retention_days)} {--dry-run : Hanya hitung, tidak menghapus}')]
#[Description('Hapus permanen board/card yang sudah diarsipkan melewati masa retensi.')]
class PruneArchives extends Command
{
    public function handle(): int
    {
        $days = (int) ($this->option('days') ?: config('taskmanager.archive_retention_days', 90));

        if ($days < 1) {
            $this->error('Retensi arsip minimal 1 hari.');

            return self::FAILURE;
        }

        $cutoff = Carbon::now()->subDays($days);
        $cards = Card::query()
            ->whereNotNull('archived_at')
            ->where('archived_at', '<', $cutoff);
        $boards = Board::query()
            ->whereNotNull('archived_at')
            ->where('archived_at', '<', $cutoff);

        $cardCount = (clone $cards)->count();
        $boardCount = (clone $boards)->count();

        if ((bool) $this->option('dry-run')) {
            $this->info(sprintf(
                '[dry-run] %d board & %d card (arsip sebelum %s) akan dihapus permanen (retensi %d hari).',
                $boardCount,
                $cardCount,
                $cutoff->toDateString(),
                $days,
            ));

            return self::SUCCESS;
        }

        $cards->delete();
        $boards->delete();

        $this->info(sprintf(
            'Prune arsip (retensi %d hari): %d board & %d card dihapus permanen.',
            $days,
            $boardCount,
            $cardCount,
        ));

        return self::SUCCESS;
    }
}
