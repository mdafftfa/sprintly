<?php

namespace App\Http\Resources;

use App\Models\Doc;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Doc
 */
class DocResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'workspaceId' => $this->workspace_id,
            'title' => $this->title,
            'content' => $this->when($this->content !== null, fn () => $this->content),
            'parentId' => $this->parent_id,
            'position' => $this->position,
            'deletedAt' => $this->deleted_at?->toJSON(),
            'createdById' => $this->created_by_id,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'createdBy' => $this->whenLoaded('createdBy', fn (): array => [
                'id' => $this->createdBy->id,
                'name' => $this->createdBy->name,
                'avatarUrl' => $this->createdBy->avatar_url,
            ]),
            'workspace' => $this->whenLoaded('workspace', fn (): array => [
                'id' => $this->workspace->id,
                'name' => $this->workspace->name,
            ]),
            'children' => self::collection($this->whenLoaded('children')),
        ];
    }
}
