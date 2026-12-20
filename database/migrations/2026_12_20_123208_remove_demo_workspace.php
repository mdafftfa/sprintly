<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const DEMO_WORKSPACE_NAME = 'AGSATU Development';

    public function up(): void
    {
        $workspaceIds = DB::table('workspaces')
            ->where('name', self::DEMO_WORKSPACE_NAME)
            ->pluck('id')
            ->all();

        if ($workspaceIds === []) {
            return;
        }

        DB::transaction(function () use ($workspaceIds): void {
            $boardIds = DB::table('boards')->whereIn('workspace_id', $workspaceIds)->pluck('id')->all();
            $statusIds = $boardIds === [] ? [] : DB::table('statuses')->whereIn('board_id', $boardIds)->pluck('id')->all();
            $cardIds = $statusIds === [] ? [] : DB::table('cards')->whereIn('status_id', $statusIds)->pluck('id')->all();
            $itemIds = $cardIds === [] ? [] : DB::table('checklist_items')->whereIn('card_id', $cardIds)->pluck('id')->all();

            if ($itemIds !== []) {
                DB::table('checklist_item_refs')->whereIn('checklist_item_id', $itemIds)->delete();
            }

            if ($cardIds !== []) {
                foreach ([
                    'card_review_votes',
                    'card_review_states',
                    'time_entries',
                    'comments',
                    'card_assignees',
                    'card_labels',
                    'gitea_links',
                    'checklist_items',
                    'activity_log',
                ] as $table) {
                    DB::table($table)->whereIn('card_id', $cardIds)->delete();
                }

                $this->deleteCardNotifications($cardIds);

                DB::table('cards')->whereIn('id', $cardIds)->delete();
            }

            if ($statusIds !== []) {
                $statusItemIds = DB::table('status_checklist_items')->whereIn('status_id', $statusIds)->pluck('id')->all();

                if ($statusItemIds !== []) {
                    DB::table('status_checklist_refs')->whereIn('item_id', $statusItemIds)->delete();
                    DB::table('status_checklist_items')->whereIn('id', $statusItemIds)->delete();
                }
            }

            DB::table('docs')->whereIn('workspace_id', $workspaceIds)->delete();
            DB::table('labels')->whereIn('board_id', $boardIds)->delete();
            DB::table('statuses')->whereIn('board_id', $boardIds)->delete();
            DB::table('boards')->whereIn('workspace_id', $workspaceIds)->delete();
            DB::table('workspace_members')->whereIn('workspace_id', $workspaceIds)->delete();
            DB::table('workspaces')->whereIn('id', $workspaceIds)->delete();
        });
    }

    public function down(): void
    {
        // Penghapusan workspace demo bersifat permanen.
    }

    /**
     * Hapus notifikasi yang merujuk card demo. Tabel notifications tidak
     * memiliki foreign key ke cards, sehingga dibersihkan eksplisit.
     *
     * @param  array<int, string>  $cardIds
     */
    private function deleteCardNotifications(array $cardIds): void
    {
        $cards = DB::table('cards')->whereIn('id', $cardIds)->get(['id', 'title']);

        foreach ($cards as $card) {
            $cardId = (string) $card->id;
            $title = (string) $card->title;

            DB::table('notifications')
                ->where('dedupe_key', 'like', '%'.$cardId.'%')
                ->delete();

            DB::table('notifications')
                ->where('title', 'like', '%"'.$title.'"%')
                ->delete();
        }
    }
};
