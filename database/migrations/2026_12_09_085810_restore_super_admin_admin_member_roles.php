<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('roles')->where('name', 'owner')->update([
            'name' => 'super_admin',
            'label' => 'Super Admin',
        ]);
        DB::table('roles')->where('name', 'manager')->update([
            'name' => 'admin',
            'label' => 'Admin',
        ]);
        DB::table('roles')->where('name', 'developer')->update([
            'name' => 'member',
            'label' => 'Member',
        ]);

        DB::table('workspace_members')->where('role', 'manager')->update(['role' => 'admin']);
        DB::table('workspace_members')->where('role', 'developer')->update(['role' => 'member']);

        Schema::table('workspace_members', function (Blueprint $table) {
            $table->string('role')->default('member')->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('roles')->where('name', 'super_admin')->update([
            'name' => 'owner',
            'label' => 'Owner',
        ]);
        DB::table('roles')->where('name', 'admin')->update([
            'name' => 'manager',
            'label' => 'Manager',
        ]);
        DB::table('roles')->where('name', 'member')->update([
            'name' => 'developer',
            'label' => 'Developer',
        ]);

        DB::table('workspace_members')->where('role', 'admin')->update(['role' => 'manager']);
        DB::table('workspace_members')->where('role', 'member')->update(['role' => 'developer']);

        Schema::table('workspace_members', function (Blueprint $table) {
            $table->string('role')->default('developer')->change();
        });
    }
};
