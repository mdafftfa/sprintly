<?php

namespace App\Http\Resources;

use App\Models\TimeEntry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TimeEntry
 */
class TimeEntryResource extends JsonResource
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
            'startedAt' => $this->started_at?->toJSON(),
            'endedAt' => $this->ended_at?->toJSON(),
            'duration' => $this->duration,
            'note' => $this->note,
            'billable' => (bool) $this->billable,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'user' => $this->whenLoaded('user', fn (): array => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'avatarUrl' => $this->user->avatar_url,
            ]),
            'card' => $this->whenLoaded('card', fn (): array => [
                'id' => $this->card->id,
                'title' => $this->card->title,
                'status' => $this->card->relationLoaded('status') && $this->card->status !== null
                    ? [
                        'id' => $this->card->status->id,
                        'title' => $this->card->status->title,
                        'board' => $this->card->status->relationLoaded('board') && $this->card->status->board !== null
                            ? [
                                'id' => $this->card->status->board->id,
                                'title' => $this->card->status->board->title,
                                'workspaceId' => $this->card->status->board->workspace_id,
                            ]
                            : null,
                    ]
                    : null,
            ]),
        ];
    }
}
