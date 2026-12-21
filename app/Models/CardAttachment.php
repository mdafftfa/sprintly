<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $card_id
 * @property string $user_id
 * @property string $file_name
 * @property string $file_path
 * @property string|null $mime_type
 * @property int $file_size
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Card $card
 * @property-read User $user
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereFileName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereFilePath($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereFileSize($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereMimeType($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereUpdatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|CardAttachment whereUserId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'user_id', 'file_name', 'file_path', 'mime_type', 'file_size'])]
class CardAttachment extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Card, $this>
     */
    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
