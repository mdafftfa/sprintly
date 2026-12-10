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
        return [
            'id' => $this->id,
            'email' => $this->email,
            'name' => $this->name,
            'avatarUrl' => $this->avatar_url,
            'giteaUsername' => $this->gitea_username,
            'role' => $this->whenLoaded('role', fn (): ?array => $this->role === null ? null : [
                'name' => $this->role->name,
                'label' => $this->role->label,
                'permissions' => $this->role->permissions,
            ]),
            'hasGiteaPat' => $this->gitea_pat !== null,
            'hasGiteaAccess' => $this->gitea_pat !== null,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
