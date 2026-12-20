<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Data awal: role bawaan dan satu akun per role (Superadmin, Admin, Member)
     * dengan password berbeda-beda.
     *
     * Workspace sengaja tidak dibuat agar daftar workspace benar-benar kosong
     * saat pertama kali dipakai. Workspace, board, dan card baru muncul setelah
     * Gitea dihubungkan dan repo disinkronkan; setiap board hasil sync langsung
     * berisi card awal di keempat status.
     *
     * Untuk data demo/E2E, aktifkan SEED_DEMO_WORKSPACE=true.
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

        if (config('taskmanager.seed_demo_workspace')) {
            $this->call(DemoWorkspaceSeeder::class);
        }
    }

    private function truncateExistingData(): void
    {
        $tables = [
            'checklist_item_refs',
            'status_checklist_refs',
            'status_checklist_items',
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
