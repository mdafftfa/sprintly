<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('card_review_votes', function (Blueprint $table): void {
            $table->string('id', 25)->primary();
            $table->string('card_id', 25);
            $table->string('user_id', 25);
            // approve | reject
            $table->string('vote', 10);
            $table->text('note')->nullable();
            $table->timestamps();

            $table->unique(['card_id', 'user_id']);
            $table->index('card_id');
            $table->foreign('card_id')->references('id')->on('cards')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('card_review_votes');
    }
};
