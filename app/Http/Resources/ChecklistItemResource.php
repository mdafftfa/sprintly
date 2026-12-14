<?php

namespace App\Http\Resources;

use App\Models\ChecklistItem;
use App\Models\ChecklistItemRef;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ChecklistItem
 */
class ChecklistItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'cardId' => $this->card_id,
            'content' => $this->content,
            'isDone' => (bool) $this->is_done,
            'position' => $this->position,
            'createdAt' => $this->created_at?->toJSON(),
            'refs' => $this->whenLoaded('refs', fn (): array => $this->refs
                ->map(fn (ChecklistItemRef $ref): array => [
                    'id' => $ref->id,
                    'refKey' => $ref->ref_key,
                    'message' => $ref->message,
                    'url' => $ref->url,
                    'author' => $ref->author,
                    'branch' => $ref->branch,
                    'createdAt' => $ref->created_at?->toJSON(),
                ])
                ->values()
                ->all()),
        ];
    }
}
