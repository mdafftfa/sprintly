<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('gitea_oauth_access_token')->nullable();
            $table->text('gitea_oauth_refresh_token')->nullable();
            $table->timestamp('gitea_oauth_expires_at')->nullable();
        });

        Schema::table('workspaces', function (Blueprint $table) {
            $table->string('gitea_repo_owner')->nullable();
            $table->string('gitea_repo_name')->nullable();
        });

        Schema::table('workspace_members', function (Blueprint $table) {
            $table->string('invited_by_id', 25)->nullable();
            $table->foreign('invited_by_id')->references('id')->on('users')->nullOnDelete();
        });

        Schema::table('boards', function (Blueprint $table) {
            $table->timestamp('archived_at')->nullable();
        });

        Schema::table('cards', function (Blueprint $table) {
            $table->boolean('is_done')->default(false);
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('archived_at')->nullable();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('user_id', 25);
            $table->string('type');
            $table->string('title');
            $table->text('message');
            $table->string('dedupe_key')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->unique(['user_id', 'dedupe_key']);
            $table->index(['user_id', 'read_at', 'created_at']);
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('time_entries', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25);
            $table->string('user_id', 25);
            $table->timestamp('started_at')->useCurrent();
            $table->timestamp('ended_at')->nullable();
            $table->integer('duration')->nullable();
            $table->text('note')->nullable();
            $table->boolean('billable')->default(false);
            $table->timestamps();

            $table->index('card_id');
            $table->index(['user_id', 'started_at']);
            $table->index(['user_id', 'ended_at']);
            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('docs', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('workspace_id', 25);
            $table->string('title');
            $table->text('content')->default('');
            $table->string('parent_id', 25)->nullable();
            $table->integer('position')->default(0);
            $table->timestamp('deleted_at')->nullable();
            $table->string('created_by_id', 25);
            $table->timestamps();

            $table->index(['workspace_id', 'parent_id', 'position']);
            $table->index(['workspace_id', 'deleted_at']);
            $table->foreign('workspace_id')->references('id')->on('workspaces')->cascadeOnDelete();
            $table->foreign('created_by_id')->references('id')->on('users');
        });

        // Self-referencing FK harus dibuat setelah tabel (dan primary key-nya) ada,
        // karena PostgreSQL menambahkan primary key via ALTER TABLE setelah foreign key.
        Schema::table('docs', function (Blueprint $table) {
            $table->foreign('parent_id')->references('id')->on('docs')->nullOnDelete();
        });

        Schema::create('list_checklist_items', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('list_id', 25);
            $table->text('content');
            $table->boolean('is_done')->default(false);
            $table->integer('position')->default(0);
            $table->integer('gitea_issue_id')->nullable();
            $table->string('gitea_repo_owner')->nullable();
            $table->string('gitea_repo_name')->nullable();
            $table->string('gitea_issue_title')->nullable();
            $table->string('gitea_issue_state')->nullable();
            $table->timestamp('last_synced_at')->nullable();
            $table->timestamp('auto_done_at')->nullable();
            $table->timestamps();

            $table->index('list_id');
            $table->index(['gitea_repo_owner', 'gitea_repo_name', 'gitea_issue_id'], 'list_checklist_items_issue_idx');
            $table->foreign('list_id')->references('id')->on('lists')->cascadeOnDelete();
        });

        Schema::create('list_checklist_refs', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('item_id', 25);
            $table->integer('issue_number');
            $table->string('source')->default('commit');
            $table->string('ref_key');
            $table->text('message')->nullable();
            $table->string('author')->nullable();
            $table->text('url')->nullable();
            $table->string('branch')->nullable();
            $table->string('push_event_id', 25)->nullable();
            $table->timestamp('created_at')->nullable();

            $table->unique(['item_id', 'source', 'ref_key'], 'list_checklist_refs_unique_ref');
            $table->index('item_id');
            $table->foreign('item_id')->references('id')->on('list_checklist_items')->cascadeOnDelete();
            $table->foreign('push_event_id')->references('id')->on('gitea_push_events')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('list_checklist_refs');
        Schema::dropIfExists('list_checklist_items');
        Schema::dropIfExists('docs');
        Schema::dropIfExists('time_entries');
        Schema::dropIfExists('notifications');

        Schema::table('cards', function (Blueprint $table) {
            $table->dropColumn(['is_done', 'completed_at', 'archived_at']);
        });

        Schema::table('boards', function (Blueprint $table) {
            $table->dropColumn('archived_at');
        });

        Schema::table('workspace_members', function (Blueprint $table) {
            $table->dropForeign(['invited_by_id']);
            $table->dropColumn('invited_by_id');
        });

        Schema::table('workspaces', function (Blueprint $table) {
            $table->dropColumn(['gitea_repo_owner', 'gitea_repo_name']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'gitea_oauth_access_token',
                'gitea_oauth_refresh_token',
                'gitea_oauth_expires_at',
            ]);
        });
    }
};
