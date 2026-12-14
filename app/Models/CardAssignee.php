<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $card_id
 * @property string $user_id
 * @property-read Card $card
 * @property-read User $user
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAssignee newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAssignee newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAssignee query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAssignee whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAssignee whereUserId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'user_id'])]
class CardAssignee extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $table = 'card_assignees';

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
