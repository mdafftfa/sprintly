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
 * @property string $workspace_id
 * @property string $title
 * @property string $content
 * @property string|null $parent_id
 * @property int $position
 * @property CarbonImmutable|null $deleted_at
 * @property string $created_by_id
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Collection<int, Doc> $children
 * @property-read int|null $children_count
 * @property-read User $createdBy
 * @property-read Doc|null $parent
 * @property-read Workspace $workspace
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereContent($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereCreatedById($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereDeletedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereParentId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc wherePosition($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereTitle($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereUpdatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Doc whereWorkspaceId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['workspace_id', 'title', 'content', 'parent_id', 'position', 'created_by_id', 'deleted_at'])]
class Doc extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'deleted_at' => 'datetime',
            'position' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * @return BelongsTo<self, $this>
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /**
     * @return HasMany<self, $this>
     */
    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('position')->orderBy('title');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }
}
