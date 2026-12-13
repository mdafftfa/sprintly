<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Rename kolom board dari "list" menjadi "status".
     */
    public function up(): void
    {
        Schema::rename('lists', 'statuses');

        Schema::table('cards', function (Blueprint $table): void {
            $table->renameColumn('list_id', 'status_id');
        });

        Schema::rename('list_checklist_items', 'status_checklist_items');

        Schema::table('status_checklist_items', function (Blueprint $table): void {
            $table->renameColumn('list_id', 'status_id');
        });

        Schema::rename('list_checklist_refs', 'status_checklist_refs');
    }

    public function down(): void
    {
        Schema::rename('status_checklist_refs', 'list_checklist_refs');

        Schema::table('status_checklist_items', function (Blueprint $table): void {
            $table->renameColumn('status_id', 'list_id');
        });

        Schema::rename('status_checklist_items', 'list_checklist_items');

        Schema::table('cards', function (Blueprint $table): void {
            $table->renameColumn('status_id', 'list_id');
        });

        Schema::rename('statuses', 'lists');
    }
};
