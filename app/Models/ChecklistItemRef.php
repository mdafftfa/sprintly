<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Commit Gitea yang menautkan sebuah item checklist card (menandai selesai).
 *
 * @property string $id
 * @property string $checklist_item_id
 * @property string $ref_key
 * @property string|null $message
 * @property string|null $author
 * @property string|null $url
 * @property string|null $branch
 * @property CarbonImmutable|null $created_at
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereAuthor($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereBranch($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereChecklistItemId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereMessage($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereRefKey($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|ChecklistItemRef whereUrl($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'checklist_item_id',
    'ref_key',
    'message',
    'author',
    'url',
    'branch',
])]
class ChecklistItemRef extends Model
{
    use HasCuid;

    public const UPDATED_AT = null;

    protected $table = 'checklist_item_refs';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }
}
