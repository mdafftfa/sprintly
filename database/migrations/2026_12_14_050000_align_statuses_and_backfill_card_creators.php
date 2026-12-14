<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // 1) Board lama memakai status "Review"; selaraskan ke "Testing"
        //    (hanya untuk board yang belum punya status "Testing").
        DB::table('statuses')
            ->whereRaw('LOWER(title) = ?', ['review'])
            ->whereNotExists(function ($query): void {
                $query->select(DB::raw(1))
                    ->from('statuses as existing')
                    ->whereColumn('existing.board_id', 'statuses.board_id')
                    ->whereRaw('LOWER(existing.title) = ?', ['testing']);
            })
            ->update(['title' => 'Testing']);

        // 2) Backfill pembuat card lama dari activity log "card_created".
        DB::table('activity_log')
            ->where('action', 'card_created')
            ->whereNotNull('user_id')
            ->orderBy('created_at')
            ->select('card_id', 'user_id')
            ->get()
            ->unique('card_id')
            ->each(function (object $log): void {
                DB::table('cards')
                    ->where('id', $log->card_id)
                    ->whereNull('created_by_id')
                    ->where('source', 'manual')
                    ->update(['created_by_id' => $log->user_id]);
            });

        // 3) Lengkapi creator_role berdasarkan peran di workspace.
        DB::table('cards')
            ->whereNotNull('created_by_id')
            ->whereNull('creator_role')
            ->select('id', 'created_by_id', 'status_id')
            ->get()
            ->each(function (object $card): void {
                $workspace = DB::table('statuses')
                    ->join('boards', 'boards.id', '=', 'statuses.board_id')
                    ->join('workspaces', 'workspaces.id', '=', 'boards.workspace_id')
                    ->where('statuses.id', $card->status_id)
                    ->select('workspaces.id as workspace_id', 'workspaces.owner_id')
                    ->first();

                if ($workspace === null) {
                    return;
                }

                $role = $workspace->owner_id === $card->created_by_id
                    ? 'owner'
                    : (DB::table('workspace_members')
                        ->where('workspace_id', $workspace->workspace_id)
                        ->where('user_id', $card->created_by_id)
                        ->value('role') ?? 'admin');

                DB::table('cards')
                    ->where('id', $card->id)
                    ->update(['creator_role' => $role]);
            });
    }

    public function down(): void
    {
        // Tidak dibalik: rename status & backfill bersifat perbaikan data.
    }
};
