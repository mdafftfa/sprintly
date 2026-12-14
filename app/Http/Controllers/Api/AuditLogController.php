<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    private const PER_PAGE = 25;

    /**
     * Jejak aktivitas seluruh workspace (card, komentar, timer, Gitea).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User && $user->hasPermission('workspaces.manage'),
            403,
            'Admin access required',
        );

        $validated = $request->validate([
            'workspaceId' => ['nullable', 'string', 'max:25'],
            'action' => ['nullable', 'string', 'max:64'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $workspaceId = is_string($validated['workspaceId'] ?? null)
            ? $validated['workspaceId']
            : null;
        $action = is_string($validated['action'] ?? null)
            ? $validated['action']
            : null;
        $from = is_string($validated['from'] ?? null)
            ? $validated['from']
            : null;
        $to = is_string($validated['to'] ?? null)
            ? $validated['to']
            : null;

        $logs = ActivityLog::query()
            ->with([
                'user:id,name,avatar_url',
                'card:id,title,status_id',
                'card.status:id,board_id,title',
                'card.status.board:id,workspace_id,title',
                'card.status.board.workspace:id,name',
            ])
            ->when($workspaceId !== null, function (Builder $query) use ($workspaceId): void {
                $query->whereHas(
                    'card.status.board',
                    fn (Builder $boardQuery): Builder => $boardQuery->where('workspace_id', $workspaceId),
                );
            })
            ->when($action !== null, function (Builder $query) use ($action): void {
                $query->where('action', $action);
            })
            ->when($from !== null, function (Builder $query) use ($from): void {
                $query->whereDate('created_at', '>=', $from);
            })
            ->when($to !== null, function (Builder $query) use ($to): void {
                $query->whereDate('created_at', '<=', $to);
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return response()->json([
            'logs' => ActivityLogResource::collection($logs->items()),
            'meta' => [
                'currentPage' => $logs->currentPage(),
                'lastPage' => $logs->lastPage(),
                'perPage' => $logs->perPage(),
                'total' => $logs->total(),
            ],
            'actions' => ActivityLog::query()
                ->select('action')
                ->distinct()
                ->orderBy('action')
                ->pluck('action')
                ->values(),
        ]);
    }
}
