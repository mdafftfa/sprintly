<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;

it('seeds a presentable demo dataset', function () {
    $this->seed();

    expect(User::query()->count())->toBe(3)
        ->and(Workspace::query()->count())->toBe(1)
        ->and(Board::query()->count())->toBe(1)
        ->and(Card::query()->count())->toBe(6);

    $review = Card::query()
        ->where('title', 'Halaman persetujuan Review / Testing')
        ->first();

    expect($review)->not->toBeNull()
        ->and($review->status->title)->toBe('Review / Testing')
        ->and($review->assignees()->count())->toBe(2)
        ->and($review->checklistItems()->count())->toBe(2);
});
