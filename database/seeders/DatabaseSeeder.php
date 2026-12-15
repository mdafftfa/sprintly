<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\CardLabel;
use App\Models\ChecklistItem;
use App\Models\Comment;
use App\Models\Doc;
use App\Models\Label;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed data demo yang sama dengan prisma/seed.js di backend lama.
     */
    public function run(): void
    {
        $this->truncateExistingData();
        $this->call(RoleSeeder::class);

        $superAdminRoleId = Role::query()->where('name', 'super_admin')->value('id');
        $adminRoleId = Role::query()->where('name', 'admin')->value('id');
        $memberRoleId = Role::query()->where('name', 'member')->value('id');

        $passwordHash = Hash::make('password123');

        $alice = User::create([
            'role_id' => $superAdminRoleId,
            'email' => 'alice@agsatu.net',
            'name' => 'Alice Wijaya',
            'password_hash' => $passwordHash,
            'gitea_username' => 'alice',
        ]);

        $bob = User::create([
            'role_id' => $adminRoleId,
            'email' => 'bob@agsatu.net',
            'name' => 'Bob Santoso',
            'password_hash' => $passwordHash,
            'gitea_username' => 'bob',
        ]);

        $charlie = User::create([
            'role_id' => $memberRoleId,
            'email' => 'charlie@agsatu.net',
            'name' => 'Charlie Putra',
            'password_hash' => $passwordHash,
        ]);

        $workspace = Workspace::create([
            'name' => 'AGSATU Development',
            'description' => 'Tim development internal AGSATU',
            'owner_id' => $alice->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $alice->id,
            'role' => 'owner',
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $bob->id,
            'role' => 'admin',
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $charlie->id,
            'role' => 'member',
        ]);

        $board = Board::create([
            'title' => 'Sprint 1 - Task Manager App',
            'color' => '#3b82f6',
            'workspace_id' => $workspace->id,
        ]);

        Label::create(['name' => 'Bug', 'color' => '#ef4444', 'board_id' => $board->id]);
        $labelFeature = Label::create(['name' => 'Feature', 'color' => '#22c55e', 'board_id' => $board->id]);
        $labelUrgent = Label::create(['name' => 'Urgent', 'color' => '#f59e0b', 'board_id' => $board->id]);
        $labelBackend = Label::create(['name' => 'Backend', 'color' => '#8b5cf6', 'board_id' => $board->id]);

        $statusTodo = BoardStatus::create(['title' => 'To Do', 'board_id' => $board->id, 'position' => 0]);
        $statusInProgress = BoardStatus::create(['title' => 'In Progress', 'board_id' => $board->id, 'position' => 1]);
        $statusReview = BoardStatus::create(['title' => 'Review / Testing', 'board_id' => $board->id, 'position' => 2]);
        $statusDone = BoardStatus::create(['title' => 'Done', 'board_id' => $board->id, 'position' => 3]);

        $card1 = Card::create([
            'title' => 'Setup project monorepo',
            'description' => 'Buat struktur folder backend dan frontend',
            'status_id' => $statusDone->id,
            'position' => 0,
            'priority' => 'high',
            'is_done' => true,
            'completed_at' => now(),
            'created_by_id' => $alice->id,
            'source' => 'manual',
            'creator_role' => 'owner',
        ]);

        $card2 = Card::create([
            'title' => 'Implementasi autentikasi JWT',
            'description' => 'Register, login, dan middleware auth',
            'status_id' => $statusDone->id,
            'position' => 1,
            'priority' => 'high',
            'is_done' => true,
            'completed_at' => now(),
            'created_by_id' => $alice->id,
            'source' => 'manual',
            'creator_role' => 'owner',
        ]);

        $card3 = Card::create([
            'title' => 'CRUD Board dan Status',
            'description' => 'API untuk membuat board dan status/kolom',
            'status_id' => $statusInProgress->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $bob->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card4 = Card::create([
            'title' => 'Drag-and-drop card antar status',
            'description' => 'Gunakan @dnd-kit untuk reorder card',
            'status_id' => $statusTodo->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $charlie->id,
            'source' => 'manual',
            'creator_role' => 'member',
        ]);

        $card5 = Card::create([
            'title' => 'Integrasi Gitea API',
            'description' => 'Link card ke issue Gitea dan tampilkan status',
            'status_id' => $statusTodo->id,
            'position' => 1,
            'priority' => 'urgent',
            'created_by_id' => $bob->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card6 = Card::create([
            'title' => 'Halaman persetujuan Review / Testing',
            'description' => 'Assignees menyetujui perubahan sebelum masuk Done',
            'status_id' => $statusReview->id,
            'position' => 0,
            'priority' => 'high',
            'created_by_id' => $charlie->id,
            'source' => 'manual',
            'creator_role' => 'member',
        ]);

        $labelAssignments = [
            [$card1->id, $labelFeature->id],
            [$card2->id, $labelFeature->id],
            [$card2->id, $labelBackend->id],
            [$card3->id, $labelBackend->id],
            [$card5->id, $labelUrgent->id],
        ];

        foreach ($labelAssignments as [$cardId, $labelId]) {
            CardLabel::create(['card_id' => $cardId, 'label_id' => $labelId]);
        }

        $assignments = [
            [$card1->id, $alice->id],
            [$card2->id, $alice->id],
            [$card3->id, $bob->id],
            [$card4->id, $charlie->id],
            [$card5->id, $bob->id],
            [$card6->id, $bob->id],
            [$card6->id, $charlie->id],
        ];

        foreach ($assignments as [$cardId, $userId]) {
            CardAssignee::create(['card_id' => $cardId, 'user_id' => $userId]);
        }

        ChecklistItem::create(['card_id' => $card3->id, 'content' => 'Endpoint list status', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card3->id, 'content' => 'Endpoint create status', 'position' => 1, 'is_done' => false]);
        ChecklistItem::create(['card_id' => $card6->id, 'content' => 'Panel persetujuan assignee', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card6->id, 'content' => 'Reset vote saat keluar Review', 'position' => 1, 'is_done' => true]);

        Doc::create([
            'workspace_id' => $workspace->id,
            'title' => 'Panduan Onboarding',
            'content' => "# Panduan Onboarding\n\n1. Login dengan akun demo.\n2. Pilih workspace.\n3. Buka board dan kerjakan card.\n4. Ajukan ke Review / Testing lalu setujui.",
            'parent_id' => null,
            'position' => 0,
            'created_by_id' => $alice->id,
        ]);

        Comment::create([
            'card_id' => $card1->id,
            'user_id' => $alice->id,
            'content' => 'Sudah selesai! Struktur monorepo sudah rapi.',
        ]);

        Comment::create([
            'card_id' => $card1->id,
            'user_id' => $bob->id,
            'content' => 'Mantap, lanjut ke auth.',
        ]);

        Comment::create([
            'card_id' => $card5->id,
            'user_id' => $bob->id,
            'content' => 'Perlu cek dokumentasi Gitea API dulu.',
        ]);

        ActivityLog::create(['card_id' => $card1->id, 'user_id' => $alice->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card2->id, 'user_id' => $alice->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card3->id, 'user_id' => $bob->id, 'action' => 'card_created']);
    }

    private function truncateExistingData(): void
    {
        $tables = [
            'checklist_item_refs',
            'card_review_votes',
            'card_review_states',
            'notifications',
            'time_entries',
            'docs',
            'checklist_items',
            'gitea_push_events',
            'activity_log',
            'gitea_links',
            'comments',
            'card_assignees',
            'card_labels',
            'cards',
            'labels',
            'statuses',
            'boards',
            'workspace_members',
            'workspaces',
            'users',
        ];

        foreach ($tables as $table) {
            DB::table($table)->delete();
        }
    }
}
