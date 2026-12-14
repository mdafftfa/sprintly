<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tautan item checklist card (checklist_items) ke commit Gitea.
     *
     * Berbeda dari `status_checklist_refs` yang menautkan item checklist status
     * (hasil sinkron issue Gitea) — keduanya tidak boleh berbagi tabel karena FK
     * item_id menunjuk ke tabel induk yang berbeda.
     */
    public function up(): void
    {
        Schema::create('checklist_item_refs', function (Blueprint $table) {
            $table->string('id', 25)->primary();
            $table->string('checklist_item_id', 25);
            $table->string('ref_key');
            $table->text('message')->nullable();
            $table->string('author')->nullable();
            $table->text('url')->nullable();
            $table->string('branch')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->unique(['checklist_item_id', 'ref_key'], 'checklist_item_refs_unique_ref');
            $table->index('checklist_item_id');
            $table->foreign('checklist_item_id')->references('id')->on('checklist_items')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('checklist_item_refs');
    }
};
