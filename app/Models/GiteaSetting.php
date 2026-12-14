<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string|null $organization
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property string|null $gitea_oauth_id
 * @property string|null $gitea_username
 * @property string|null $gitea_oauth_access_token
 * @property string|null $gitea_oauth_refresh_token
 * @property CarbonImmutable|null $gitea_oauth_expires_at
 * @property array<array-key, mixed>|null $organizations
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereGiteaOauthAccessToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereGiteaOauthExpiresAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereGiteaOauthId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereGiteaOauthRefreshToken($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereGiteaUsername($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereOrganization($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereOrganizations($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|GiteaSetting whereUpdatedAt($value)
 *
 * @mixin \Eloquent
 */
#[Fillable([
    'organization',
    'gitea_oauth_id',
    'gitea_username',
    'gitea_oauth_access_token',
    'gitea_oauth_refresh_token',
    'gitea_oauth_expires_at',
])]
class GiteaSetting extends Model
{
    public $incrementing = false;

    protected $keyType = 'int';

    /**
     * @return array<int, string>
     */
    public function configuredOrganizations(): array
    {
        $organizations = $this->organizations;

        if (is_array($organizations) && $organizations !== []) {
            return array_values(array_filter($organizations, 'is_string'));
        }

        return filled($this->organization) ? [(string) $this->organization] : [];
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'gitea_oauth_access_token' => 'encrypted',
            'gitea_oauth_refresh_token' => 'encrypted',
            'gitea_oauth_expires_at' => 'datetime',
            'organizations' => 'array',
        ];
    }
}
