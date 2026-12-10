<?php

namespace App\Http\Resources;

use App\Models\CardLabel;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CardLabel
 */
class CardLabelResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'cardId' => $this->card_id,
            'labelId' => $this->label_id,
            'label' => LabelResource::make($this->whenLoaded('label')),
        ];
    }
}
