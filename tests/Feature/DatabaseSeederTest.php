<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Hash;

it('seeds a presentable demo dataset', function () {
    $this->seed();

    expect(User::query()->count())->toBe(3)
        ->and(User::query()->whereNotNull('email_verified_at')->count())->toBe(3)
        ->and(Workspace::query()->count())->toBe(1)
        ->and(Board::query()->count())->toBe(1)
        ->and(Card::query()->count())->toBe(6);

    // Akun demo berbasis role dengan password berbeda.
    expect(User::query()->orderBy('name')->pluck('name')->all())
        ->toBe(['Admin', 'Member', 'Superadmin']);

    $accounts = [
        'superadmin@agsatu.net' => 'Superadmin#2026',
        'admin@agsatu.net' => 'Admin#2026',
        'member@agsatu.net' => 'Member#2026',
    ];

    foreach ($accounts as $email => $password) {
        $user = User::query()->where('email', $email)->first();
        expect($user)->not->toBeNull()
            ->and(Hash::check($password, (string) $user->password_hash))->toBeTrue();
    }

    $review = Card::query()
        ->where('title', 'Halaman persetujuan Review / Testing')
        ->first();

    expect($review)->not->toBeNull()
        ->and($review->status->title)->toBe('Review / Testing')
        ->and($review->assignees()->count())->toBe(2)
        ->and($review->checklistItems()->count())->toBe(2);
});
