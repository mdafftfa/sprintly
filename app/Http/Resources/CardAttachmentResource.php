<?php

namespace App\Http\Resources;

use App\Models\CardAttachment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CardAttachment
 */
class CardAttachmentResource extends JsonResource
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
            'fileName' => $this->file_name,
            'mimeType' => $this->mime_type,
            'fileSize' => $this->file_size,
            'createdAt' => $this->created_at?->toJSON(),
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}
