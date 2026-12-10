<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('email')->unique();
            $table->string('name');
            $table->string('password_hash')->nullable();
            $table->string('avatar_url')->nullable();
            // Gitea PAT terenkripsi AES-256-GCM (fitur link card/issue).
            $table->text('gitea_pat')->nullable();
            $table->string('gitea_username')->nullable();
            // Gitea OAuth (login/register via akun Gitea, beda dari PAT).
            $table->string('gitea_oauth_id')->nullable()->unique();
            // Reset password: simpan HASH (sha256) dari token, bukan token mentah.
            $table->string('password_reset_token')->nullable()->unique();
            $table->timestamp('password_reset_expires')->nullable();
            $table->timestamps();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sessions');
        Schema::dropIfExists('users');
    }
};
