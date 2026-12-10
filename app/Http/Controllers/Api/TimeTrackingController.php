<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TimeEntryResource;
use App\Services\TimeTrackingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TimeTrackingController extends Controller
{
    public function __construct(private readonly TimeTrackingService $timeTracking) {}

    public function running(Request $request): JsonResponse
    {
        $entry = $this->timeTracking->getRunningTimer($request->user());

        return response()->json([
            'entry' => $entry !== null ? new TimeEntryResource($entry) : null,
        ]);
    }

    public function start(Request $request, string $cardId): JsonResponse
    {
        $entry = $this->timeTracking->startTimer(
            $request->user(),
            $cardId,
            $request->only(['note']),
        );

        return response()->json(['entry' => new TimeEntryResource($entry)], 201);
    }

    public function stop(Request $request): JsonResponse
    {
        $entry = $this->timeTracking->stopTimer($request->user(), $request->only(['note']));

        return response()->json(['entry' => new TimeEntryResource($entry)]);
    }

    public function manual(Request $request, string $cardId): JsonResponse
    {
        $data = $request->validate([
            'startedAt' => ['required', 'date'],
            'endedAt' => ['required', 'date'],
            'note' => ['nullable', 'string', 'max:500'],
            'billable' => ['nullable', 'boolean'],
        ]);

        $entry = $this->timeTracking->addManualEntry($request->user(), $cardId, $data);

        return response()->json(['entry' => new TimeEntryResource($entry)], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'startedAt' => ['nullable', 'date'],
            'endedAt' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:500'],
            'billable' => ['nullable', 'boolean'],
        ]);

        $entry = $this->timeTracking->updateEntry($request->user(), $id, $data);

        return response()->json(['entry' => new TimeEntryResource($entry)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->timeTracking->removeEntry($request->user(), $id);

        return response()->noContent();
    }

    public function byCard(Request $request, string $cardId): JsonResponse
    {
        return response()->json([
            'entries' => TimeEntryResource::collection(
                $this->timeTracking->listByCard($request->user(), $cardId),
            ),
        ]);
    }

    public function summary(Request $request, string $boardId): JsonResponse
    {
        return response()->json([
            'summary' => (object) $this->timeTracking->summaryByBoard($request->user(), $boardId),
        ]);
    }

    public function report(Request $request): JsonResponse
    {
        $request->validate([
            'workspaceId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'cardId' => ['nullable', 'string'],
        ]);

        $result = $this->timeTracking->report($request->user(), [
            'workspaceId' => (string) $request->query('workspaceId'),
            'from' => $request->query('from'),
            'to' => $request->query('to'),
            'cardId' => $request->query('cardId'),
        ]);

        $result['entries'] = TimeEntryResource::collection($result['entries']);

        return response()->json($result);
    }
}
