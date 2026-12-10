<?php

namespace App\Http\Resources;

use App\Models\GiteaPushEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin GiteaPushEvent
 */
class GiteaPushEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'repoOwner' => $this->repo_owner,
            'repoName' => $this->repo_name,
            'branch' => $this->branch,
            'pusherName' => $this->pusher_name,
            'commits' => $this->commits ?? [],
            'createdAt' => $this->created_at?->toJSON(),
        ];
    }
}
