<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Card\AddCardAssigneeRequest;
use App\Http\Requests\Card\AddCardLabelRequest;
use App\Http\Requests\Card\CreateCardRequest;
use App\Http\Requests\Card\UpdateCardRequest;
use App\Http\Resources\ActivityLogResource;
use App\Http\Resources\CardAssigneeResource;
use App\Http\Resources\CardLabelResource;
use App\Http\Resources\CardResource;
use App\Http\Resources\ChecklistItemResource;
use App\Models\User;
use App\Services\CardService;
use App\Services\GiteaReviewService;
use App\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CardController extends Controller
{
    public function __construct(
        private readonly CardService $cards,
        private readonly PermissionService $permissions,
        private readonly GiteaReviewService $reviews,
    ) {}

    public function store(CreateCardRequest $request): JsonResponse
    {
        $data = $request->payload();

        $card = $this->cards->create($request->user(), $data['statusId'], [
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'priority' => $data['priority'] ?? null,
            'dueDate' => $data['dueDate'] ?? null,
        ]);

        return response()->json(['card' => new CardResource($card)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $card = $this->cards->getById($request->user(), $id);

        // Gate review Gitea disinkronkan saat detail card dibuka, bukan lewat
        // jadwal periodik. Cooldown di service mencegah panggilan berulang.
        $beforeStatusId = $card->status_id;
        $this->reviews->syncCardIfStale($card);

        if ($card->status_id !== $beforeStatusId) {
            $card = $this->cards->getById($request->user(), $id);
        }

        $user = $request->user();
        $workspaceId = $this->permissions->workspaceIdFromCard($id);
        $role = $user instanceof User
            ? $this->permissions->role($user, $workspaceId)
            : 'member';

        $canManageAssignees = $user instanceof User && (
            $this->permissions->isCardCreator($user, $card)
            || ($card->created_by_id === null && $this->permissions->isAdmin($user, $workspaceId))
        );

        return response()->json([
            'card' => new CardResource($card),
            'canManage' => in_array($role, ['owner', 'admin'], true),
            'canDelete' => $user instanceof User && $this->permissions->canDeleteCard($user, $card),
            'canManageAssignees' => $canManageAssignees,
        ]);
    }

    public function update(UpdateCardRequest $request, string $id): JsonResponse
    {
        $card = $this->cards->update($request->user(), $id, $request->validated());

        return response()->json(['card' => new CardResource($card)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        if ($request->query('permanent') === 'true') {
            $this->cards->remove($request->user(), $id);
        } else {
            $this->cards->archive($request->user(), $id);
        }

        return response()->noContent();
    }

    public function restore(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'card' => new CardResource($this->cards->restore($request->user(), $id)),
        ]);
    }

    public function addLabel(AddCardLabelRequest $request, string $id): JsonResponse
    {
        $result = $this->cards->addLabel(
            $request->user(),
            $id,
            $request->validated()['labelId'],
        );

        return response()->json(['result' => new CardLabelResource($result)], 201);
    }

    public function removeLabel(Request $request, string $id, string $labelId): Response
    {
        $this->cards->removeLabel($request->user(), $id, $labelId);

        return response()->noContent();
    }

    public function addAssignee(AddCardAssigneeRequest $request, string $id): JsonResponse
    {
        $result = $this->cards->addAssignee(
            $request->user(),
            $id,
            $request->validated()['userId'],
        );

        return response()->json(['result' => new CardAssigneeResource($result)], 201);
    }

    public function removeAssignee(Request $request, string $id, string $userId): Response
    {
        $this->cards->removeAssignee($request->user(), $id, $userId);

        return response()->noContent();
    }

    public function activity(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'logs' => ActivityLogResource::collection(
                $this->cards->listActivity($request->user(), $id),
            ),
        ]);
    }

    public function addChecklistItem(Request $request, string $id): JsonResponse
    {
        $item = $this->cards->addChecklistItem(
            $request->user(),
            $id,
            (string) $request->input('content', ''),
        );

        return response()->json(['item' => new ChecklistItemResource($item)], 201);
    }

    public function updateChecklistItem(Request $request, string $id, string $itemId): JsonResponse
    {
        $item = $this->cards->updateChecklistItem(
            $request->user(),
            $id,
            $itemId,
            $request->only(['content', 'isDone']),
        );

        return response()->json(['item' => new ChecklistItemResource($item)]);
    }

    public function removeChecklistItem(Request $request, string $id, string $itemId): Response
    {
        $this->cards->removeChecklistItem($request->user(), $id, $itemId);

        return response()->noContent();
    }

    public function linkChecklistRef(Request $request, string $id, string $itemId): JsonResponse
    {
        $validated = $request->validate([
            'sha' => ['required', 'string', 'min:7', 'max:64'],
            'message' => ['nullable', 'string', 'max:500'],
            'author' => ['nullable', 'string', 'max:255'],
            'url' => ['nullable', 'string', 'max:500'],
            'branch' => ['nullable', 'string', 'max:255'],
        ]);

        $ref = $this->cards->linkChecklistCommit($request->user(), $id, $itemId, $validated);

        return response()->json([
            'ref' => [
                'id' => $ref->id,
                'refKey' => $ref->ref_key,
                'message' => $ref->message,
                'url' => $ref->url,
                'author' => $ref->author,
                'branch' => $ref->branch,
            ],
        ], 201);
    }

    public function unlinkChecklistRef(Request $request, string $id, string $itemId, string $refId): Response
    {
        $this->cards->unlinkChecklistCommit($request->user(), $id, $itemId, $refId);

        return response()->noContent();
    }
}
