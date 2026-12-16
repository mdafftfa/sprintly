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
     * Data demo siap presentasi: satu akun per role (Superadmin, Admin, Member)
     * dengan password berbeda-beda, agar mudah dibedakan saat demo KP.
     */
    public function run(): void
    {
        $this->truncateExistingData();
        $this->call(RoleSeeder::class);

        $superAdminRoleId = Role::query()->where('name', 'super_admin')->value('id');
        $adminRoleId = Role::query()->where('name', 'admin')->value('id');
        $memberRoleId = Role::query()->where('name', 'member')->value('id');

        $superAdmin = User::create([
            'role_id' => $superAdminRoleId,
            'email' => 'superadmin@agsatu.net',
            'name' => 'Superadmin',
            'password_hash' => Hash::make('Superadmin#2026'),
            'gitea_username' => 'superadmin',
        ]);

        $admin = User::create([
            'role_id' => $adminRoleId,
            'email' => 'admin@agsatu.net',
            'name' => 'Admin',
            'password_hash' => Hash::make('Admin#2026'),
            'gitea_username' => 'admin',
        ]);

        $member = User::create([
            'role_id' => $memberRoleId,
            'email' => 'member@agsatu.net',
            'name' => 'Member',
            'password_hash' => Hash::make('Member#2026'),
        ]);

        foreach ([$superAdmin, $admin, $member] as $seededUser) {
            $seededUser->forceFill(['email_verified_at' => now()])->save();
        }

        $workspace = Workspace::create([
            'name' => 'AGSATU Development',
            'description' => 'Tim development internal AGSATU',
            'owner_id' => $superAdmin->id,
            'gitea_repo_owner' => 'agsatu',
            'gitea_repo_name' => 'task-manager',
            'gitea_default_branch' => 'main',
            'gitea_repo_created_at' => '2026-12-01 10:00:00',
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $superAdmin->id,
            'role' => 'owner',
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $admin->id,
            'role' => 'admin',
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $member->id,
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
            'created_by_id' => $superAdmin->id,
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
            'created_by_id' => $superAdmin->id,
            'source' => 'manual',
            'creator_role' => 'owner',
        ]);

        $card3 = Card::create([
            'title' => 'CRUD Board dan Status',
            'description' => 'API untuk membuat board dan status/kolom',
            'status_id' => $statusInProgress->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $admin->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card4 = Card::create([
            'title' => 'Drag-and-drop card antar status',
            'description' => 'Gunakan @dnd-kit untuk reorder card',
            'status_id' => $statusTodo->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $member->id,
            'source' => 'manual',
            'creator_role' => 'member',
        ]);

        $card5 = Card::create([
            'title' => 'Integrasi Gitea API',
            'description' => 'Link card ke issue Gitea dan tampilkan status',
            'status_id' => $statusTodo->id,
            'position' => 1,
            'priority' => 'urgent',
            'created_by_id' => $admin->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card6 = Card::create([
            'title' => 'Halaman persetujuan Review / Testing',
            'description' => 'Assignees menyetujui perubahan sebelum masuk Done',
            'status_id' => $statusReview->id,
            'position' => 0,
            'priority' => 'high',
            'created_by_id' => $member->id,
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
            [$card1->id, $superAdmin->id],
            [$card2->id, $superAdmin->id],
            [$card3->id, $admin->id],
            [$card4->id, $member->id],
            [$card5->id, $admin->id],
            [$card6->id, $admin->id],
            [$card6->id, $member->id],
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
            'content' => "# Panduan Onboarding\n\n1. Login dengan akun demo sesuai role.\n2. Pilih workspace.\n3. Buka board dan kerjakan card.\n4. Ajukan ke Review / Testing lalu setujui.",
            'parent_id' => null,
            'position' => 0,
            'created_by_id' => $superAdmin->id,
        ]);

        Comment::create([
            'card_id' => $card1->id,
            'user_id' => $superAdmin->id,
            'content' => 'Sudah selesai! Struktur monorepo sudah rapi.',
        ]);

        Comment::create([
            'card_id' => $card1->id,
            'user_id' => $admin->id,
            'content' => 'Mantap, lanjut ke auth.',
        ]);

        Comment::create([
            'card_id' => $card5->id,
            'user_id' => $admin->id,
            'content' => 'Perlu cek dokumentasi Gitea API dulu.',
        ]);

        ActivityLog::create(['card_id' => $card1->id, 'user_id' => $superAdmin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card2->id, 'user_id' => $superAdmin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card3->id, 'user_id' => $admin->id, 'action' => 'card_created']);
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
