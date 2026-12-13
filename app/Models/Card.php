<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'title',
    'description',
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

    public function labels(): HasMany
    {
        return $this->hasMany(CardLabel::class);
    }

    public function assignees(): HasMany
    {
        return $this->hasMany(CardAssignee::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function giteaLinks(): HasMany
    {
        return $this->hasMany(GiteaLink::class);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    public function checklistItems(): HasMany
    {
        return $this->hasMany(ChecklistItem::class);
    }

    public function timeEntries(): HasMany
    {
        return $this->hasMany(TimeEntry::class);
    }

    public function scopeActive($query)
    {
        return $query->whereNull('archived_at');
    }
}
