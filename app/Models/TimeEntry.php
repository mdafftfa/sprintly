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
 * @property CarbonImmutable|null $started_at
 * @property CarbonImmutable|null $ended_at
 * @property int|null $duration
 * @property string|null $note
 * @property bool $billable
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Card $card
 * @property-read User $user
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereBillable($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereDuration($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereEndedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereNote($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereStartedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereUpdatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|TimeEntry whereUserId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['card_id', 'user_id', 'started_at', 'ended_at', 'duration', 'note', 'billable'])]
class TimeEntry extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'billable' => 'boolean',
            'duration' => 'integer',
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
