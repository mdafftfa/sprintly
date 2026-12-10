<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['card_id', 'label_id'])]
class CardLabel extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }

    public function label(): BelongsTo
    {
        return $this->belongsTo(Label::class);
    }
}
