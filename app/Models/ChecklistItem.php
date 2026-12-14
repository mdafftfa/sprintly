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
 * @property string $id
 * @property string $card_id
 * @property string $content
 * @property bool $is_done
 * @property int $position
 * @property CarbonImmutable|null $created_at
 * @property-read Card $card
 * @property-read Collection<int, ChecklistItemRef> $refs
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem whereContent($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem whereIsDone($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItem wherePosition($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'content', 'is_done', 'position'])]
class ChecklistItem extends Model
{
    use HasCuid;

    public const UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_done' => 'boolean',
            'created_at' => 'datetime',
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
     * Commit/history yang menandai item ini selesai.
     *
     * @return HasMany<ChecklistItemRef, $this>
     */
    public function refs(): HasMany
    {
        return $this->hasMany(ChecklistItemRef::class, 'checklist_item_id');
    }
}
