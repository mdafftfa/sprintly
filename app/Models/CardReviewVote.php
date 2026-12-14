<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Persetujuan (vote) seorang assignee terhadap perubahan pada card yang sedang
 * berada di tahap Review / Testing.
 *
 * @property string $id
 * @property string $card_id
 * @property string $user_id
 * @property string $vote approve|reject
 * @property string|null $note
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Card $card
 * @property-read User $user
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote whereNote($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote whereUserId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardReviewVote whereVote($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'user_id', 'vote', 'note'])]
class CardReviewVote extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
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

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
