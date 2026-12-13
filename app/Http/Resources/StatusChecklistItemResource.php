<?php

namespace App\Http\Resources;

use App\Models\StatusChecklistItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin StatusChecklistItem
 */
class StatusChecklistItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'statusId' => $this->status_id,
            'content' => $this->content,
            'isDone' => (bool) $this->is_done,
            'position' => $this->position,
            'giteaIssueId' => $this->gitea_issue_id,
            'giteaRepoOwner' => $this->gitea_repo_owner,
            'giteaRepoName' => $this->gitea_repo_name,
            'giteaIssueTitle' => $this->gitea_issue_title,
            'giteaIssueState' => $this->gitea_issue_state,
            'lastSyncedAt' => $this->last_synced_at?->toJSON(),
            'autoDoneAt' => $this->auto_done_at?->toJSON(),
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
