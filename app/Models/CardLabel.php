<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $card_id
 * @property string $label_id
 * @property-read Card $card
 * @property-read Label $label
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardLabel newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardLabel newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardLabel query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardLabel whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardLabel whereLabelId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'label_id'])]
class CardLabel extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    /**
     * @return BelongsTo<Card, $this>
     */
    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }

    /**
     * @return BelongsTo<Label, $this>
     */
    public function label(): BelongsTo
    {
        return $this->belongsTo(Label::class);
    }
}
