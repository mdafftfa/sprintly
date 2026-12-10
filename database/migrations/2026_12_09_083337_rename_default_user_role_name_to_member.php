<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Rename the default role identifier.
     */
    public function up(): void
    {
        DB::table('roles')
            ->where('name', 'user')
            ->update(['name' => 'member']);
    }

    /**
     * Restore the previous role identifier.
     */
    public function down(): void
    {
        DB::table('roles')
            ->where('name', 'member')
            ->update(['name' => 'user']);
    }
};
