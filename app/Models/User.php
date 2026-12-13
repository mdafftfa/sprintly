<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $gitea_oauth_expires_at
 * @property Carbon|null $password_reset_expires
 */
#[Fillable([
    'role_id',
    'email',
    'name',
    'password_hash',
    'avatar_url',
    'gitea_pat',
    'gitea_username',
    'gitea_oauth_id',
    'gitea_oauth_access_token',
    'gitea_oauth_refresh_token',
    'gitea_oauth_expires_at',
    'password_reset_token',
    'password_reset_expires',
])]
#[Hidden([
    'password_hash',
    'remember_token',
    'gitea_pat',
    'gitea_oauth_access_token',
    'gitea_oauth_refresh_token',
    'password_reset_token',
])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasCuid, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password_reset_expires' => 'datetime',
            'gitea_oauth_access_token' => 'encrypted',
            'gitea_oauth_refresh_token' => 'encrypted',
            'gitea_oauth_expires_at' => 'datetime',
        ];
    }

    public function getAuthPassword(): string
    {
        return (string) $this->password_hash;
    }

    /**
     * @return BelongsTo<Role, $this>
     */
    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    /**
     * Cek permission dari role global user (bukan role workspace).
     */
    public function hasPermission(string $permission): bool
    {
        return $this->role?->allows($permission) ?? false;
    }

    public function ownedWorkspaces(): HasMany
    {
        return $this->hasMany(Workspace::class, 'owner_id');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    public function cardAssignments(): HasMany
    {
        return $this->hasMany(CardAssignee::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    public function timeEntries(): HasMany
    {
        return $this->hasMany(TimeEntry::class);
    }

    public function createdDocs(): HasMany
    {
        return $this->hasMany(Doc::class, 'created_by_id');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }
}
