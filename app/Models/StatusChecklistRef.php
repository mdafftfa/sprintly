<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $item_id
 * @property int $issue_number
 * @property string $source
 * @property string $ref_key
 * @property string|null $message
 * @property string|null $author
 * @property string|null $url
 * @property string|null $branch
 * @property string|null $push_event_id
 * @property CarbonImmutable|null $created_at
 * @property-read StatusChecklistItem $item
 * @property-read GiteaPushEvent|null $pushEvent
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereAuthor($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereBranch($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereIssueNumber($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereItemId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereMessage($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef wherePushEventId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereRefKey($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereSource($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistRef whereUrl($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'item_id',
    'issue_number',
    'source',
    'ref_key',
    'message',
    'author',
    'url',
    'branch',
    'push_event_id',
])]
class StatusChecklistRef extends Model
{
    use HasCuid;

    public const UPDATED_AT = null;

    protected $table = 'status_checklist_refs';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'issue_number' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<StatusChecklistItem, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(StatusChecklistItem::class, 'item_id');
    }

    /**
     * @return BelongsTo<GiteaPushEvent, $this>
     */
    public function pushEvent(): BelongsTo
    {
        return $this->belongsTo(GiteaPushEvent::class, 'push_event_id');
    }
}
