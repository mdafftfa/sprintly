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
 * @property int $gitea_issue_id
 * @property string $gitea_repo_owner
 * @property string $gitea_repo_name
 * @property string|null $gitea_issue_title
 * @property string|null $gitea_issue_state
 * @property CarbonImmutable|null $last_synced_at
 * @property CarbonImmutable|null $created_at
 * @property-read Card $card
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereCardId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereGiteaIssueId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereGiteaIssueState($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereGiteaIssueTitle($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereGiteaRepoName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereGiteaRepoOwner($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaLink whereLastSyncedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'card_id',
    'gitea_issue_id',
    'gitea_repo_owner',
    'gitea_repo_name',
    'gitea_issue_title',
    'gitea_issue_state',
    'last_synced_at',
])]
class GiteaLink extends Model
{
    use HasCuid;

    public const UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'last_synced_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Card, $this>
     */
    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }
}
