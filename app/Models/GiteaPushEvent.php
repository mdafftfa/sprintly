<?php

namespace App\Models;

use App\Models\Concerns\HasCuid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Catatan mentah tiap push event dari webhook Gitea, dipakai "push tracker"
 * di level board/dashboard.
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
