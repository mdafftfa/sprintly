<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property string $id
 * @property string $title
 * @property string|null $description
 * @property string $status_id
 * @property int $position
 * @property CarbonImmutable|null $due_date
 * @property string $priority
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property bool $is_done
 * @property CarbonImmutable|null $completed_at
 * @property CarbonImmutable|null $archived_at
 * @property string|null $created_by_id
 * @property string $source
 * @property string|null $creator_role
 * @property-read Collection<int, ActivityLog> $activities
 * @property-read int|null $activities_count
 * @property-read Collection<int, CardAttachment> $attachments
 * @property-read int|null $attachments_count
 * @property-read Collection<int, CardAssignee> $assignees
 * @property-read int|null $assignees_count
 * @property-read Collection<int, ChecklistItem> $checklistItems
 * @property-read int|null $checklist_items_count
 * @property-read Collection<int, Comment> $comments
 * @property-read int|null $comments_count
 * @property-read User|null $creator
 * @property-read Collection<int, GiteaLink> $giteaLinks
 * @property-read int|null $gitea_links_count
 * @property-read Collection<int, CardLabel> $labels
 * @property-read int|null $labels_count
 * @property-read Collection<int, CardReviewVote> $reviewVotes
 * @property-read int|null $review_votes_count
 * @property-read BoardStatus $status
 * @property-read Collection<int, TimeEntry> $timeEntries
 * @property-read int|null $time_entries_count
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card active()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereArchivedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereCompletedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereCreatedById($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereCreatorRole($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereDescription($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereDueDate($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereIsDone($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card wherePosition($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card wherePriority($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereSource($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereStatusId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereTitle($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Card whereUpdatedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'title',
    'description',
    'created_by_id',
    'source',
    'creator_role',
    'status_id',
    'position',
    'due_date',
    'priority',
    'is_done',
    'completed_at',
    'archived_at',
])]
class Card extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'due_date' => 'datetime',
            'is_done' => 'boolean',
            'completed_at' => 'datetime',
            'archived_at' => 'datetime',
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
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    /**
     * @return HasMany<CardLabel, $this>
     */
    public function labels(): HasMany
    {
        return $this->hasMany(CardLabel::class);
    }

    /**
     * @return HasMany<CardAssignee, $this>
     */
    public function assignees(): HasMany
    {
        return $this->hasMany(CardAssignee::class);
    }

    /**
     * @return HasOne<CardReviewState, $this>
     */
    public function reviewState(): HasOne
    {
        return $this->hasOne(CardReviewState::class);
    }

    /**
     * @return HasMany<CardAttachment, $this>
     */
    public function attachments(): HasMany
    {
        return $this->hasMany(CardAttachment::class);
    }

    /**
     * @return HasMany<Comment, $this>
     */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /**
     * @return HasMany<GiteaLink, $this>
     */
    public function giteaLinks(): HasMany
    {
        return $this->hasMany(GiteaLink::class);
    }

    /**
     * @return HasMany<ActivityLog, $this>
     */
    public function activities(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    /**
     * @return HasMany<ChecklistItem, $this>
     */
    public function checklistItems(): HasMany
    {
        return $this->hasMany(ChecklistItem::class);
    }

    /**
     * @return HasMany<CardReviewVote, $this>
     */
    public function reviewVotes(): HasMany
    {
        return $this->hasMany(CardReviewVote::class);
    }

    /**
     * @return HasMany<TimeEntry, $this>
     */
    public function timeEntries(): HasMany
    {
        return $this->hasMany(TimeEntry::class);
    }

    /**
     * @param  Builder<Card>  $query
     * @return Builder<Card>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNull('archived_at');
    }
}
