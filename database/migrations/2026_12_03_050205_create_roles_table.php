<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Role global per user berisi daftar ability ("bisa apa").
     * Role per workspace tetap disimpan di workspace_members.role.
     */
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('name')->unique();
            $table->string('label');
            $table->text('description')->nullable();
            // Daftar ability, contoh: ["cards.manage", "reports.view"]. "*" = semua.
            $table->json('abilities');
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('role_id', 25)->nullable()->after('id');
            $table->foreign('role_id')->references('id')->on('roles')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropColumn('role_id');
        });

        Schema::dropIfExists('roles');
    }
};
