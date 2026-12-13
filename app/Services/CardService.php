<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\CardLabel;
use App\Models\ChecklistItem;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;

class CardService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @param  array{title: string, description?: string|null, priority?: string|null, dueDate?: string|null}  $data
     */
    public function create(User $user, string $statusId, array $data): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromList($statusId);
        $this->permissions->requireMembership($user, $workspaceId);

        $maxPosition = Card::query()->where('status_id', $statusId)->max('position');

        $card = Card::create([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'priority' => $data['priority'] ?? 'normal',
            'due_date' => ! empty($data['dueDate']) ? Carbon::parse($data['dueDate']) : null,
            'status_id' => $statusId,
            'position' => ($maxPosition ?? -1) + 1,
        ]);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_created',
            'metadata' => ['title' => $card->title],
        ]);

        return $card;
    }

    public function getById(User $user, string $cardId): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $card = Card::query()
            ->with([
                'status:id,title,board_id',
                'labels.label',
                'assignees.user:id,name,avatar_url',
                'comments' => fn ($query) => $query
                    ->orderBy('created_at')
                    ->with('user:id,name,avatar_url'),
                'giteaLinks',
                'checklistItems' => fn ($query) => $query->orderBy('position'),
            ])
            ->find($cardId);

        if ($card === null) {
            throw new ApiException(404, 'Card not found');
        }

        return $card;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(User $user, string $cardId, array $data): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $card = Card::findOrFail($cardId);
        $payload = Arr::only($data, ['title', 'description', 'priority', 'position', 'statusId']);

        if (array_key_exists('statusId', $payload)) {
            $payload['status_id'] = $payload['statusId'];
            unset($payload['statusId']);
        }

        if (array_key_exists('dueDate', $data)) {
            $payload['due_date'] = ! empty($data['dueDate']) ? Carbon::parse($data['dueDate']) : null;
        }

        if (array_key_exists('isDone', $data)) {
            $payload['is_done'] = (bool) $data['isDone'];
            $payload['completed_at'] = $data['isDone'] ? now() : null;
        }

        $card->update($payload);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_updated',
            'metadata' => $data,
        ]);

        return $card->refresh();
    }

    public function archive(User $user, string $cardId): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $card = Card::findOrFail($cardId);
        $card->update(['archived_at' => now()]);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_archived',
            'metadata' => ['title' => $card->title],
        ]);

        return $card->refresh();
    }

    public function restore(User $user, string $cardId): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $card = Card::findOrFail($cardId);
        $card->update(['archived_at' => null]);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_restored',
            'metadata' => ['title' => $card->title],
        ]);

        return $card->refresh();
    }

    public function remove(User $user, string $cardId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        Card::findOrFail($cardId)->delete();
    }

    public function addLabel(User $user, string $cardId, string $labelId): CardLabel
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return CardLabel::create([
            'card_id' => $cardId,
            'label_id' => $labelId,
        ]);
    }

    public function removeLabel(User $user, string $cardId, string $labelId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $deleted = CardLabel::query()
            ->where('card_id', $cardId)
            ->where('label_id', $labelId)
            ->delete();

        if ($deleted === 0) {
            throw new ApiException(404, 'Resource not found');
        }
    }

    public function addAssignee(User $user, string $cardId, string $assigneeUserId): CardAssignee
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $assignment = CardAssignee::create([
            'card_id' => $cardId,
            'user_id' => $assigneeUserId,
        ]);

        try {
            app(NotificationService::class)->createForCardAssigned($cardId, $assigneeUserId, $user->id);
        } catch (\Throwable $exception) {
            report($exception);
        }

        return $assignment;
    }

    public function removeAssignee(User $user, string $cardId, string $assigneeUserId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $deleted = CardAssignee::query()
            ->where('card_id', $cardId)
            ->where('user_id', $assigneeUserId)
            ->delete();

        if ($deleted === 0) {
            throw new ApiException(404, 'Resource not found');
        }
    }

    /**
     * @return Collection<int, ActivityLog>
     */
    public function listActivity(User $user, string $cardId): Collection
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return ActivityLog::query()
            ->where('card_id', $cardId)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->with('user:id,name,avatar_url')
            ->get();
    }

    public function addChecklistItem(User $user, string $cardId, string $content): ChecklistItem
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $maxPosition = ChecklistItem::query()->where('card_id', $cardId)->max('position');

        return ChecklistItem::create([
            'card_id' => $cardId,
            'content' => $content,
            'position' => ($maxPosition ?? -1) + 1,
        ]);
    }

    /**
     * @param  array{content?: string|null, isDone?: bool|null}  $data
     */
    public function updateChecklistItem(User $user, string $cardId, string $itemId, array $data): ChecklistItem
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $item = ChecklistItem::query()
            ->where('id', $itemId)
            ->where('card_id', $cardId)
            ->first();

        if ($item === null) {
            throw new ApiException(404, 'Checklist item not found');
        }

        $payload = [];

        if (array_key_exists('content', $data)) {
            $payload['content'] = $data['content'];
        }

        if (array_key_exists('isDone', $data)) {
            $payload['is_done'] = (bool) $data['isDone'];
        }

        $item->update($payload);

        return $item->refresh();
    }

    public function removeChecklistItem(User $user, string $cardId, string $itemId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $item = ChecklistItem::query()
            ->where('id', $itemId)
            ->where('card_id', $cardId)
            ->first();

        if ($item === null) {
            throw new ApiException(404, 'Checklist item not found');
        }

        $item->delete();
    }
}
