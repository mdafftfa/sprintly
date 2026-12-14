<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Status (kolom) pada board.
 *
 * @property string $id
 * @property string $title
 * @property string $board_id
 * @property int $position
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Board $board
 * @property-read Collection<int, Card> $cards
 * @property-read int|null $cards_count
 * @property-read Collection<int, StatusChecklistItem> $checklistItems
 * @property-read int|null $checklist_items_count
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus whereBoardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus wherePosition($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus whereTitle($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|BoardStatus whereUpdatedAt($value)
 *
 * @mixin \Eloquent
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
