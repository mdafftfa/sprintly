<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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

    public function item(): BelongsTo
    {
        return $this->belongsTo(StatusChecklistItem::class, 'item_id');
    }

    public function pushEvent(): BelongsTo
    {
        return $this->belongsTo(GiteaPushEvent::class, 'push_event_id');
    }
}
