<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\CardLabel;
use App\Models\ChecklistItem;
use App\Models\ChecklistItemRef;
use App\Models\Comment;
use App\Models\Doc;
use App\Models\Label;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Workspace demo (nama mengikuti APP_NAME) beserta board dan card contoh.
 *
 * Tidak dipanggil oleh DatabaseSeeder secara default agar aplikasi mulai
 * dengan daftar workspace kosong. Aktifkan lewat SEED_DEMO_WORKSPACE=true
 * bila membutuhkan data contoh (dipakai E2E atau demo lokal).
 */
class DemoWorkspaceSeeder extends Seeder
{
    public function run(): void
    {
        $appName = trim((string) config('app.name', 'Sprintly'));
        $appName = $appName !== '' ? $appName : 'Sprintly';

        if (Workspace::query()->where('name', $appName)->exists()) {
            return;
        }

        $users = User::query()
            ->whereIn('email', [
                'superadmin@agsatu.net',
                'admin@agsatu.net',
                'member@agsatu.net',
            ])
            ->get()
            ->keyBy('email');

        $superAdmin = $users->get('superadmin@agsatu.net');
        $admin = $users->get('admin@agsatu.net');
        $member = $users->get('member@agsatu.net');

        if (! $superAdmin instanceof User || ! $admin instanceof User || ! $member instanceof User) {
            throw new RuntimeException(
                'Jalankan DatabaseSeeder terlebih dahulu sebelum DemoWorkspaceSeeder.',
            );
        }

        $workspace = Workspace::create([
            'name' => $appName,
            'description' => "Workspace awal aplikasi {$appName}",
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
            'description' => 'Siapkan struktur monorepo: folder backend Laravel dan frontend React/Inertia, konfigurasi Vite, serta skrip build awal.',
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
            'description' => 'Implementasi register, login, logout, middleware JWT, dan opsi Ingat saya 30 hari.',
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
            'description' => 'API untuk membuat, mengubah, dan menghapus board serta empat status tetap: To Do, In Progress, Review / Testing, Done.',
            'status_id' => $statusInProgress->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $admin->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card4 = Card::create([
            'title' => 'Drag-and-drop card antar status',
            'description' => 'Atur posisi card di kolom dengan @dnd-kit; perpindahan status dilakukan dari halaman detail card agar tercatat di audit.',
            'status_id' => $statusTodo->id,
            'position' => 0,
            'priority' => 'normal',
            'created_by_id' => $member->id,
            'source' => 'manual',
            'creator_role' => 'member',
        ]);

        $card5 = Card::create([
            'title' => 'Integrasi Gitea API',
            'description' => 'Hubungkan card ke issue Gitea, tampilkan status CI/review, dan tarik riwayat commit.',
            'status_id' => $statusTodo->id,
            'position' => 1,
            'priority' => 'urgent',
            'created_by_id' => $admin->id,
            'source' => 'manual',
            'creator_role' => 'admin',
        ]);

        $card6 = Card::create([
            'title' => 'Halaman persetujuan Review / Testing',
            'description' => 'Assignees menyetujui atau menolak perubahan sebelum card masuk Done; vote di-reset saat keluar Review.',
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
            [$card4->id, $labelFeature->id],
            [$card5->id, $labelUrgent->id],
            [$card6->id, $labelFeature->id],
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

        ChecklistItem::create(['card_id' => $card1->id, 'content' => 'Inisialisasi repo dan struktur monorepo', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card1->id, 'content' => 'Konfigurasi Laravel, Inertia, dan Vite', 'position' => 1, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card2->id, 'content' => 'Endpoint register, login, dan logout', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card2->id, 'content' => 'Middleware JWT dan opsi Ingat saya 30 hari', 'position' => 1, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card3->id, 'content' => 'Endpoint list status', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card3->id, 'content' => 'Endpoint create status', 'position' => 1, 'is_done' => false]);
        ChecklistItem::create(['card_id' => $card3->id, 'content' => 'Validasi empat status tetap', 'position' => 2, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card4->id, 'content' => 'Urutan card tersimpan setelah dipindahkan', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card4->id, 'content' => 'Sinkronkan perubahan status ke audit log', 'position' => 1, 'is_done' => false]);
        ChecklistItem::create(['card_id' => $card5->id, 'content' => 'Simpan token OAuth Gitea terenkripsi', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card5->id, 'content' => 'Tautkan card ke issue Gitea', 'position' => 1, 'is_done' => false]);
        ChecklistItem::create(['card_id' => $card6->id, 'content' => 'Panel persetujuan assignee', 'position' => 0, 'is_done' => true]);
        ChecklistItem::create(['card_id' => $card6->id, 'content' => 'Reset vote saat keluar Review', 'position' => 1, 'is_done' => true]);

        // Card demo To Do punya checklist yang sudah tertaut commit agar alur
        // To Do → In Progress → Review / Testing bisa didemokan.
        $card4Checklist = ChecklistItem::query()
            ->where('card_id', $card4->id)
            ->orderBy('position')
            ->first();

        if ($card4Checklist !== null) {
            ChecklistItemRef::create([
                'checklist_item_id' => $card4Checklist->id,
                'ref_key' => 'demo-commit-card4',
                'message' => 'feat: simpan urutan card dan audit status',
                'author' => 'member',
                'url' => 'https://gitea.agsatu.net/agsatu/task-manager/commit/demo-commit-card4',
                'branch' => 'main',
            ]);
        }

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
            'card_id' => $card2->id,
            'user_id' => $admin->id,
            'content' => 'Token JWT sudah terpasang di semua rute API.',
        ]);

        Comment::create([
            'card_id' => $card3->id,
            'user_id' => $superAdmin->id,
            'content' => 'Status tetap sudah divalidasi di service.',
        ]);

        Comment::create([
            'card_id' => $card4->id,
            'user_id' => $member->id,
            'content' => 'Urutan card sudah mengikuti posisi terakhir.',
        ]);

        Comment::create([
            'card_id' => $card5->id,
            'user_id' => $admin->id,
            'content' => 'Perlu cek dokumentasi Gitea API dulu.',
        ]);

        Comment::create([
            'card_id' => $card5->id,
            'user_id' => $superAdmin->id,
            'content' => 'Webhook HMAC sudah siap diuji.',
        ]);

        Comment::create([
            'card_id' => $card6->id,
            'user_id' => $admin->id,
            'content' => 'Mohon cek checklist sebelum menyetujui perubahan.',
        ]);

        ActivityLog::create(['card_id' => $card1->id, 'user_id' => $superAdmin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card2->id, 'user_id' => $superAdmin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card3->id, 'user_id' => $admin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card4->id, 'user_id' => $member->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card5->id, 'user_id' => $admin->id, 'action' => 'card_created']);
        ActivityLog::create(['card_id' => $card6->id, 'user_id' => $member->id, 'action' => 'card_created']);
    }
}
