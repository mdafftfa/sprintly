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
use App\Services\CardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CardController extends Controller
{
    public function __construct(private readonly CardService $cards) {}

    public function store(CreateCardRequest $request): JsonResponse
    {
        $data = $request->validated();

        $card = $this->cards->create($request->user(), $data['statusId'], $data);

        return response()->json(['card' => new CardResource($card)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'card' => new CardResource($this->cards->getById($request->user(), $id)),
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
}
