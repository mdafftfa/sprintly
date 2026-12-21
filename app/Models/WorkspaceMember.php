<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $workspace_id
 * @property string $user_id
 * @property string $role
 * @property string $status
 * @property CarbonImmutable|null $joined_at
 * @property string|null $invited_by_id
 * @property-read User|null $invitedBy
 * @property-read User|null $user
 * @property-read Workspace $workspace
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereInvitedById($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereJoinedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereRole($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereStatus($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereUserId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|WorkspaceMember whereWorkspaceId($value)
 *
 * @mixin \Eloquent
 */
#[Fillable(['workspace_id', 'user_id', 'role', 'status', 'joined_at', 'invited_by_id'])]
class WorkspaceMember extends Model
{
    use HasCuid;

    public $timestamps = false;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'joined_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function invitedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by_id');
    }
}
