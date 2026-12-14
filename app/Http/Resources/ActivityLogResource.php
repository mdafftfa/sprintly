<?php

namespace App\Http\Resources;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ActivityLog
 */
class ActivityLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'cardId' => $this->card_id,
            'userId' => $this->user_id,
            'action' => $this->action,
            'metadata' => $this->metadata,
            'createdAt' => $this->created_at?->toJSON(),
            'user' => UserResource::make($this->whenLoaded('user')),
            'card' => $this->whenLoaded('card', function (): ?array {
                $card = $this->card;

                if ($card === null) {
                    return null;
                }

                return [
                    'id' => $card->id,
                    'title' => $card->title,
                    'boardId' => $card->status->board->id,
                    'boardTitle' => $card->status->board->title,
                    'workspaceId' => $card->status->board->workspace->id,
                    'workspaceName' => $card->status->board->workspace->name,
                ];
            }),
        ];
    }
}
