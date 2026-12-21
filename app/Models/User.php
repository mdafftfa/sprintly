<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $gitea_oauth_expires_at
 * @property Carbon|null $password_reset_expires
 * @property string $id
 * @property string $email
 * @property string $name
 * @property string|null $password_hash
 * @property string|null $avatar_url
 * @property string|null $gitea_pat
 * @property string|null $gitea_username
 * @property string|null $bio
 * @property string|null $location
 * @property string|null $website
 * @property int $followers_count
 * @property int $following_count
 * @property CarbonImmutable|null $gitea_joined_at
 * @property string|null $gitea_html_url
 * @property CarbonImmutable|null $gitea_profile_synced_at
 * @property string|null $gitea_oauth_id
 * @property string|null $password_reset_token
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property string|null $gitea_oauth_access_token
 * @property string|null $gitea_oauth_refresh_token
 * @property string|null $role_id
 * @property bool $is_active
 * @property string|null $remember_token
 * @property-read Role|null $role
 *
 * @method static \Database\Factories\UserFactory factory($count = null, $state = [])
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereAvatarUrl($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereEmail($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaOauthAccessToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaOauthExpiresAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaOauthId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaOauthRefreshToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaPat($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereGiteaUsername($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User wherePasswordHash($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User wherePasswordResetExpires($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User wherePasswordResetToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereRememberToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereRoleId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|User whereUpdatedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'role_id',
    'is_active',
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
    'bio',
    'location',
    'website',
    'followers_count',
    'following_count',
    'gitea_joined_at',
    'gitea_html_url',
    'gitea_profile_synced_at',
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
    use HasCuid, HasFactory;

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
            'gitea_joined_at' => 'datetime',
            'gitea_profile_synced_at' => 'datetime',
            'followers_count' => 'integer',
            'following_count' => 'integer',
            'is_active' => 'boolean',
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
}
