<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $hasGiteaOAuthAccess = filled($this->gitea_oauth_access_token)
            && ($this->gitea_oauth_expires_at === null || $this->gitea_oauth_expires_at->isFuture());

        return [
            'id' => $this->id,
            'email' => $this->email,
            'name' => $this->name,
            'avatarUrl' => $this->avatar_url,
            'giteaUsername' => $this->gitea_username,
            'bio' => $this->bio,
            'location' => $this->location,
            'website' => $this->website,
            'followers' => (int) $this->followers_count,
            'following' => (int) $this->following_count,
            'joinedAt' => $this->gitea_joined_at?->toJSON() ?? $this->created_at?->toJSON(),
            'role' => $this->whenLoaded('role', fn (): ?array => $this->role === null ? null : [
                'name' => $this->role->name,
                'label' => $this->role->label,
                'permissions' => $this->role->permissions,
            ]),
            'hasGiteaPat' => $this->gitea_pat !== null,
            'hasGiteaAccess' => $this->gitea_pat !== null || $hasGiteaOAuthAccess,
            'isActive' => (bool) $this->is_active,
            'emailVerified' => $this->email_verified_at !== null,
            'pendingVerification' => $this->email_verification_token !== null,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
