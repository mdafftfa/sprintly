<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('card_review_states', function (Blueprint $table): void {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25)->unique();
            // passed | failed | pending | missing
            $table->string('verdict', 20);
            // success | failed | pending | missing
            $table->string('checks_state', 20);
            // approved | changes_requested | missing
            $table->string('reviews_state', 20);
            $table->integer('approvals')->default(0);
            $table->integer('change_requests')->default(0);
            $table->json('details')->nullable();
            $table->timestamp('checked_at')->nullable();
            $table->timestamps();

            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('card_review_states');
    }
};
