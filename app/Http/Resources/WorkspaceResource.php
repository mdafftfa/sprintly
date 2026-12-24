<?php

namespace App\Http\Resources;

use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Workspace
 *
 * @property string|null $role
 * @property bool|null $matched_boards_only
 * @property int|null $archived_boards_count
 * @property int|null $archived_cards_count
 */
class WorkspaceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'ownerId' => $this->owner_id,
            'giteaRepoOwner' => $this->gitea_repo_owner,
            'giteaRepoName' => $this->gitea_repo_name,
            'giteaDefaultBranch' => $this->gitea_default_branch,
            'giteaRepoCreatedAt' => $this->gitea_repo_created_at?->toJSON(),
            'giteaRepoUrl' => $this->gitea_repo_url,
            'giteaRepoAvatarUrl' => $this->gitea_repo_avatar_url,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'role' => $this->when($this->role !== null, fn (): mixed => $this->role),
            'matchedBoardsOnly' => (bool) ($this->matched_boards_only ?? false),
            'owner' => UserResource::make($this->whenLoaded('owner')),
            'boards' => BoardResource::collection($this->whenLoaded('boards')),
            'members' => WorkspaceMemberResource::collection($this->whenLoaded('members')),
            '_count' => $this->when(
                $this->boards_count !== null || $this->members_count !== null,
                fn (): array => array_filter([
                    'boards' => $this->boards_count,
                    'members' => $this->members_count,
                    'archivedBoards' => $this->archived_boards_count,
                    'archivedCards' => $this->archived_cards_count,
                ], fn ($value): bool => $value !== null),
            ),
        ];
    }
}
