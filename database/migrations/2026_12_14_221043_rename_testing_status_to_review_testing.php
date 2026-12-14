<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Status ketiga kini bernama "Review / Testing" (tetap 4 status fix).
        DB::table('statuses')
            ->whereRaw('LOWER(title) = ?', ['testing'])
            ->update(['title' => 'Review / Testing']);
    }

    public function down(): void
    {
        DB::table('statuses')
            ->where('title', 'Review / Testing')
            ->update(['title' => 'Testing']);
    }
};
