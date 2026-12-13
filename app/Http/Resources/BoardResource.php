<?php

namespace App\Http\Resources;

use App\Models\Board;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Board
 */
class BoardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'workspaceId' => $this->workspace_id,
            'color' => $this->color,
            'archivedAt' => $this->archived_at?->toJSON(),
            'workspace' => $this->whenLoaded('workspace', fn (): array => [
                'id' => $this->workspace->id,
                'giteaRepoOwner' => $this->workspace->gitea_repo_owner,
                'giteaRepoName' => $this->workspace->gitea_repo_name,
            ]),
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'labels' => LabelResource::collection($this->whenLoaded('labels')),
            'statuses' => BoardStatusResource::collection($this->whenLoaded('statuses')),
            '_count' => $this->when(
                $this->statuses_count !== null,
                fn (): array => ['statuses' => $this->statuses_count],
            ),
        ];
    }
}
