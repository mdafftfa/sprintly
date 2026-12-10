<?php

namespace App\Http\Resources;

use App\Models\GiteaLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin GiteaLink
 */
class GiteaLinkResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'cardId' => $this->card_id,
            'giteaIssueId' => $this->gitea_issue_id,
            'giteaRepoOwner' => $this->gitea_repo_owner,
            'giteaRepoName' => $this->gitea_repo_name,
            'giteaIssueTitle' => $this->gitea_issue_title,
            'giteaIssueState' => $this->gitea_issue_state,
            'lastSyncedAt' => $this->last_synced_at?->toJSON(),
            'createdAt' => $this->created_at?->toJSON(),
        ];
    }
}
