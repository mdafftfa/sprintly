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
 * @property string $status_id
 * @property string $content
 * @property bool $is_done
 * @property int $position
 * @property int|null $gitea_issue_id
 * @property string|null $gitea_repo_owner
 * @property string|null $gitea_repo_name
 * @property string|null $gitea_issue_title
 * @property string|null $gitea_issue_state
 * @property CarbonImmutable|null $last_synced_at
 * @property CarbonImmutable|null $auto_done_at
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Collection<int, StatusChecklistRef> $pushRefs
 * @property-read int|null $push_refs_count
 * @property-read BoardStatus $status
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereAutoDoneAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereContent($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereGiteaIssueId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereGiteaIssueState($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereGiteaIssueTitle($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereGiteaRepoName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereGiteaRepoOwner($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereIsDone($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereLastSyncedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem wherePosition($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereStatusId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|StatusChecklistItem whereUpdatedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'status_id',
    'content',
    'is_done',
    'position',
    'gitea_issue_id',
    'gitea_repo_owner',
    'gitea_repo_name',
    'gitea_issue_title',
    'gitea_issue_state',
    'last_synced_at',
    'auto_done_at',
])]
class StatusChecklistItem extends Model
{
    use HasCuid;

    protected $table = 'status_checklist_items';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_done' => 'boolean',
            'position' => 'integer',
            'gitea_issue_id' => 'integer',
            'last_synced_at' => 'datetime',
            'auto_done_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<BoardStatus, $this>
     */
    public function status(): BelongsTo
    {
        return $this->belongsTo(BoardStatus::class, 'status_id');
    }

    /**
     * @return HasMany<StatusChecklistRef, $this>
     */
    public function pushRefs(): HasMany
    {
        return $this->hasMany(StatusChecklistRef::class, 'item_id');
    }
}
