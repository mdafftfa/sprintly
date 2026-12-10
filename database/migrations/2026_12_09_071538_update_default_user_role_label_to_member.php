<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Update the visible label for the default role.
     */
    public function up(): void
    {
        DB::table('roles')
            ->where('name', 'user')
            ->update(['label' => 'Member']);
    }

    /**
     * Restore the previous visible label.
     */
    public function down(): void
    {
        DB::table('roles')
            ->where('name', 'user')
            ->update(['label' => 'User']);
    }
};
