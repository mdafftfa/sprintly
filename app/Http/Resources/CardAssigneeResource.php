<?php

namespace App\Http\Resources;

use App\Models\CardAssignee;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CardAssignee
 */
class CardAssigneeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'cardId' => $this->card_id,
            'userId' => $this->user_id,
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}
