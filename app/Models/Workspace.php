<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property string $id
 * @property string $name
 * @property string|null $description
 * @property string $owner_id
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property string|null $gitea_repo_owner
 * @property string|null $gitea_repo_name
 * @property string|null $gitea_default_branch
 * @property CarbonImmutable|null $gitea_repo_created_at
 * @property string|null $gitea_repo_url
 * @property string|null $gitea_repo_avatar_url
 * @property string|null $role Peran user pada workspace ini (di-set runtime).
 * @property-read Collection<int, Board> $boards
 * @property-read int|null $boards_count
 * @property-read Collection<int, Doc> $docs
 * @property-read int|null $docs_count
 * @property-read Collection<int, WorkspaceMember> $members
 * @property-read int|null $members_count
 * @property-read User|null $owner
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereDescription($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaDefaultBranch($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaRepoCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaRepoAvatarUrl($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaRepoName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaRepoOwner($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereGiteaRepoUrl($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereOwnerId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Workspace whereUpdatedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'name',
    'description',
    'owner_id',
    'gitea_repo_owner',
    'gitea_repo_name',
    'gitea_default_branch',
    'gitea_repo_created_at',
    'gitea_repo_url',
    'gitea_repo_avatar_url',
])]
class Workspace extends Model
{
    use HasCuid;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'gitea_repo_created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * @return HasMany<WorkspaceMember, $this>
     */
    public function members(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    /**
     * @return HasMany<Board, $this>
     */
    public function boards(): HasMany
    {
        return $this->hasMany(Board::class);
    }

    /**
     * @return HasMany<Doc, $this>
     */
    public function docs(): HasMany
    {
        return $this->hasMany(Doc::class);
    }
}
