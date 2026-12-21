<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('bio')->nullable();
            $table->string('location', 100)->nullable();
            $table->string('website', 255)->nullable();
            $table->unsignedInteger('followers_count')->default(0);
            $table->unsignedInteger('following_count')->default(0);
            $table->timestamp('gitea_joined_at')->nullable();
            $table->string('gitea_html_url')->nullable();
            $table->timestamp('gitea_profile_synced_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'bio',
                'location',
                'website',
                'followers_count',
                'following_count',
                'gitea_joined_at',
                'gitea_html_url',
                'gitea_profile_synced_at',
            ]);
        });
    }
};
