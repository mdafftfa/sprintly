<?php

namespace App\Http\Resources;

use App\Models\BoardStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin BoardStatus
 */
class BoardStatusResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'boardId' => $this->board_id,
            'position' => $this->position,
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'cards' => CardResource::collection($this->whenLoaded('cards')),
        ];
    }
}
