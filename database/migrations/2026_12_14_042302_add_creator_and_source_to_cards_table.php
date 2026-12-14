<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $table): void {
            // Pembuat card (null untuk card hasil auto-import Gitea).
            $table->string('created_by_id', 25)->nullable()->after('description');
            // Sumber card: 'manual' (dibuat pengguna) atau 'gitea' (issue Gitea).
            $table->string('source', 20)->default('manual')->after('created_by_id');
            // Snapshot peran pembuat di workspace: owner/admin/member.
            $table->string('creator_role', 20)->nullable()->after('source');

            $table->foreign('created_by_id')
                ->references('id')
                ->on('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('cards', function (Blueprint $table): void {
            $table->dropForeign(['created_by_id']);
            $table->dropColumn(['created_by_id', 'source', 'creator_role']);
        });
    }
};
