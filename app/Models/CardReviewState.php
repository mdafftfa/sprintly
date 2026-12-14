<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Hasil evaluasi gate review Gitea untuk satu card: gabungan status check/CI
 * dan review pull request. Dipakai untuk mengizinkan/menolak perpindahan ke Done.
 *
 * @property string $id
 * @property string $card_id
 * @property string $verdict
 * @property string $checks_state
 * @property string $reviews_state
 * @property int $approvals
 * @property int $change_requests
 * @property array<array-key, mixed>|null $details
 * @property CarbonImmutable|null $checked_at
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Card $card
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewState newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewState newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewState query()
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'card_id',
    'verdict',
    'checks_state',
    'reviews_state',
    'approvals',
    'change_requests',
    'details',
    'checked_at',
])]
class CardReviewState extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'approvals' => 'integer',
            'change_requests' => 'integer',
            'details' => 'array',
            'checked_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Card, $this>
     */
    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }
}
