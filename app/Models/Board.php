<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['title', 'workspace_id', 'color', 'archived_at'])]
class Board extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'archived_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function statuses(): HasMany
    {
        return $this->hasMany(BoardStatus::class);
    }

    public function labels(): HasMany
    {
        return $this->hasMany(Label::class);
    }

    public function scopeActive($query)
    {
        return $query->whereNull('archived_at');
    }
}
