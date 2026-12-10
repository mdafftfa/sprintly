<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Kolom pada board. Nama kelas `BoardList` karena `List` keyword PHP,
 * tabelnya tetap `lists` (sama seperti schema Prisma).
 */
#[Fillable(['title', 'board_id', 'position'])]
class BoardList extends Model
{
    use HasCuid;

    protected $table = 'lists';

    public function board(): BelongsTo
    {
        return $this->belongsTo(Board::class);
    }

    public function cards(): HasMany
    {
        return $this->hasMany(Card::class, 'list_id');
    }

    public function checklistItems(): HasMany
    {
        return $this->hasMany(ListChecklistItem::class, 'list_id');
    }
}
