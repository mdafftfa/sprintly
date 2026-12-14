<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Catatan mentah tiap push event dari webhook Gitea, dipakai "push tracker"
 * di level board/dashboard.
 *
 * @property string $id
 * @property string $repo_owner
 * @property string $repo_name
 * @property string $branch
 * @property string|null $pusher_name
 * @property array<array-key, mixed> $commits
 * @property CarbonImmutable|null $created_at
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereBranch($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereCommits($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent wherePusherName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereRepoName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaPushEvent whereRepoOwner($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['repo_owner', 'repo_name', 'branch', 'pusher_name', 'commits'])]
class GiteaPushEvent extends Model
{
    use HasCuid;

    public const UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'commits' => 'array',
            'created_at' => 'datetime',
        ];
    }
}
