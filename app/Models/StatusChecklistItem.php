<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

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

    public function status(): BelongsTo
    {
        return $this->belongsTo(BoardStatus::class, 'status_id');
    }

    public function pushRefs(): HasMany
    {
        return $this->hasMany(StatusChecklistRef::class, 'item_id');
    }
}
