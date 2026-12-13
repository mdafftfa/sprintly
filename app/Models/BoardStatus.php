<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Status (kolom) pada board.
 */
#[Fillable(['title', 'board_id', 'position'])]
class BoardStatus extends Model
{
    use HasCuid;

    protected $table = 'statuses';

    /**
     * @return BelongsTo<Board, $this>
     */
    public function board(): BelongsTo
    {
        return $this->belongsTo(Board::class);
    }

    /**
     * @return HasMany<Card, $this>
     */
    public function cards(): HasMany
    {
        return $this->hasMany(Card::class, 'status_id');
    }

    /**
     * @return HasMany<StatusChecklistItem, $this>
     */
    public function checklistItems(): HasMany
    {
        return $this->hasMany(StatusChecklistItem::class, 'status_id');
    }
}
