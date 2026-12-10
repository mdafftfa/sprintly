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
        Schema::create('workspaces', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('name');
            $table->string('description', 500)->nullable();
            $table->string('owner_id', 25);
            $table->timestamps();

            $table->foreign('owner_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('workspace_members', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('workspace_id', 25);
            $table->string('user_id', 25);
            // owner, admin, member
            $table->string('role')->default('member');
            // pending = baru diundang, accepted = sudah aktif jadi member.
            $table->string('status')->default('accepted');
            $table->timestamp('joined_at')->useCurrent();

            $table->unique(['workspace_id', 'user_id']);
            $table->foreign('workspace_id')->references('id')->on('workspaces')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('boards', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('title');
            $table->string('workspace_id', 25);
            $table->string('color')->default('#3b82f6');
            $table->timestamps();

            $table->foreign('workspace_id')->references('id')->on('workspaces')->cascadeOnDelete();
        });

        Schema::create('lists', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('title');
            $table->string('board_id', 25);
            $table->integer('position')->default(0);
            $table->timestamps();

            $table->foreign('board_id')->references('id')->on('boards')->cascadeOnDelete();
        });

        Schema::create('cards', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('list_id', 25);
            $table->integer('position')->default(0);
            $table->timestamp('due_date')->nullable();
            // low, normal, high, urgent
            $table->string('priority')->default('normal');
            $table->timestamps();

            $table->foreign('list_id')->references('id')->on('lists')->cascadeOnDelete();
        });

        Schema::create('labels', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('name');
            $table->string('color');
            $table->string('board_id', 25);

            $table->foreign('board_id')->references('id')->on('boards')->cascadeOnDelete();
        });

        Schema::create('card_labels', function (Blueprint $table) {
            $table->string('card_id', 25);
            $table->string('label_id', 25);

            $table->primary(['card_id', 'label_id']);
            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
            $table->foreign('label_id')->references('id')->on('labels')->cascadeOnDelete();
        });

        Schema::create('card_assignees', function (Blueprint $table) {
            $table->string('card_id', 25);
            $table->string('user_id', 25);

            $table->primary(['card_id', 'user_id']);
            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('comments', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->text('content');
            $table->string('card_id', 25);
            $table->string('user_id', 25);
            $table->timestamps();

            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('gitea_links', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25);
            $table->integer('gitea_issue_id');
            $table->string('gitea_repo_owner');
            $table->string('gitea_repo_name');
            $table->string('gitea_issue_title')->nullable();
            $table->string('gitea_issue_state')->nullable();
            $table->timestamp('last_synced_at')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->unique(['card_id', 'gitea_issue_id', 'gitea_repo_owner', 'gitea_repo_name'], 'gitea_links_unique');
            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
        });

        Schema::create('activity_log', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25)->nullable();
            $table->string('user_id', 25)->nullable();
            $table->string('action');
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->foreign('card_id')->references('id')->on('cards')->nullOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });

        Schema::create('gitea_push_events', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('repo_owner');
            $table->string('repo_name');
            $table->string('branch');
            $table->string('pusher_name')->nullable();
            $table->json('commits');
            $table->timestamp('created_at')->nullable();

            $table->index(['repo_owner', 'repo_name']);
        });

        Schema::create('checklist_items', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25);
            $table->text('content');
            $table->boolean('is_done')->default(false);
            $table->integer('position')->default(0);
            $table->timestamp('created_at')->nullable();

            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('checklist_items');
        Schema::dropIfExists('gitea_push_events');
        Schema::dropIfExists('activity_log');
        Schema::dropIfExists('gitea_links');
        Schema::dropIfExists('comments');
        Schema::dropIfExists('card_assignees');
        Schema::dropIfExists('card_labels');
        Schema::dropIfExists('labels');
        Schema::dropIfExists('cards');
        Schema::dropIfExists('lists');
        Schema::dropIfExists('boards');
        Schema::dropIfExists('workspace_members');
        Schema::dropIfExists('workspaces');
    }
};
