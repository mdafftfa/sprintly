<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    /**
     * Daftar role global beserta permission-nya. Aman dijalankan berulang.
     */
    public function run(): void
    {
        $roles = [
            [
                'name' => 'super_admin',
                'label' => 'Super Admin',
                'description' => 'Akses penuh ke semua fitur aplikasi.',
                'permissions' => ['*'],
            ],
            [
                'name' => 'admin',
                'label' => 'Admin',
                'description' => 'Mengelola workspace, board, dan konten, tapi tidak bisa mengubah role akun.',
                'permissions' => [
                    'workspaces.manage',
                    'boards.manage',
                    'cards.manage',
                    'docs.manage',
                    'reports.view',
                    'gitea.manage',
                ],
            ],
            [
                'name' => 'member',
                'label' => 'Member',
                'description' => 'Mengerjakan card, menulis doc, dan melihat laporan.',
                'permissions' => [
                    'cards.manage',
                    'docs.manage',
                    'reports.view',
                ],
            ],
        ];

        foreach ($roles as $role) {
            Role::updateOrCreate(['name' => $role['name']], $role);
        }
    }
}
