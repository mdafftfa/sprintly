<?php

namespace App\Http\Resources;

use App\Models\Card;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Card
 */
class CardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'statusId' => $this->status_id,
            'position' => $this->position,
            'dueDate' => $this->due_date?->toJSON(),
            'priority' => $this->priority,
            'isDone' => (bool) $this->is_done,
            'completedAt' => $this->completed_at?->toJSON(),
            'archivedAt' => $this->archived_at?->toJSON(),
            'createdAt' => $this->created_at?->toJSON(),
            'updatedAt' => $this->updated_at?->toJSON(),
            'status' => $this->whenLoaded('status', fn (): array => [
                'id' => $this->status->id,
                'title' => $this->status->title,
                'boardId' => $this->status->board_id,
            ]),
            'source' => $this->source,
            'creatorRole' => $this->creator_role,
            'createdBy' => $this->created_by_id !== null && $this->relationLoaded('creator')
                ? UserResource::make($this->creator)
                : null,
            'labels' => CardLabelResource::collection($this->whenLoaded('labels')),
            'assignees' => CardAssigneeResource::collection($this->whenLoaded('assignees')),
            'comments' => CommentResource::collection($this->whenLoaded('comments')),
            'attachments' => CardAttachmentResource::collection($this->whenLoaded('attachments')),
            'giteaLinks' => GiteaLinkResource::collection($this->whenLoaded('giteaLinks')),
            'checklistItems' => ChecklistItemResource::collection($this->whenLoaded('checklistItems')),
            '_count' => $this->when(
                $this->comments_count !== null || $this->gitea_links_count !== null,
                fn (): array => array_filter([
                    'comments' => $this->comments_count,
                    'giteaLinks' => $this->gitea_links_count,
                ], fn ($value): bool => $value !== null),
            ),
        ];
    }
}
