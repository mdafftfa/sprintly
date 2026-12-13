<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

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
