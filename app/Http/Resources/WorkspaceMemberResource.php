<?php

namespace App\Http\Resources;

use App\Models\WorkspaceMember;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin WorkspaceMember
 */
class WorkspaceMemberResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'workspaceId' => $this->workspace_id,
            'userId' => $this->user_id,
            'role' => $this->role,
            'status' => $this->status,
            'joinedAt' => $this->joined_at?->toJSON(),
            'user' => UserResource::make($this->whenLoaded('user')),
            'workspace' => WorkspaceResource::make($this->whenLoaded('workspace')),
        ];
    }
}
