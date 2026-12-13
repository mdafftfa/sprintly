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
        Schema::table('gitea_settings', function (Blueprint $table) {
            $table->string('organization')->nullable()->change();
            $table->string('gitea_oauth_id')->nullable();
            $table->string('gitea_username')->nullable();
            $table->text('gitea_oauth_access_token')->nullable();
            $table->text('gitea_oauth_refresh_token')->nullable();
            $table->timestamp('gitea_oauth_expires_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('gitea_settings')->whereNull('organization')->delete();

        Schema::table('gitea_settings', function (Blueprint $table) {
            $table->dropColumn([
                'gitea_oauth_id',
                'gitea_username',
                'gitea_oauth_access_token',
                'gitea_oauth_refresh_token',
                'gitea_oauth_expires_at',
            ]);
            $table->string('organization')->nullable(false)->change();
        });
    }
};
