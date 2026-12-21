<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Board\CreateBoardRequest;
use App\Http\Requests\Board\UpdateBoardRequest;
use App\Http\Resources\BoardResource;
use App\Models\User;
use App\Services\BoardService;
use App\Services\ImpactService;
use App\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class BoardController extends Controller
{
    public function __construct(
        private readonly BoardService $boards,
        private readonly ImpactService $impact,
        private readonly PermissionService $permissions,
    ) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'boards' => BoardResource::collection(
                $this->boards->listByWorkspace($request->user(), $request->query('workspaceId')),
            ),
        ]);
    }

    public function store(CreateBoardRequest $request): JsonResponse
    {
        $data = $request->payload();

        $board = $this->boards->create($request->user(), $data['workspaceId'], [
            'title' => $data['title'],
            'color' => $data['color'] ?? null,
        ]);

        return response()->json(['board' => new BoardResource($board)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        $board = $this->boards->getById($user, $id);

        return response()->json([
            'board' => new BoardResource($board),
            'canManageLabels' => $user instanceof User
                && $this->permissions->isAdmin($user, $board->workspace_id),
        ]);
    }

    public function update(UpdateBoardRequest $request, string $id): JsonResponse
    {
        $board = $this->boards->update($request->user(), $id, $request->validated());

        return response()->json(['board' => new BoardResource($board)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        if ($request->query('permanent') === 'true') {
            $this->boards->remove($request->user(), $id);
        } else {
            $this->boards->archive($request->user(), $id);
        }

        return response()->noContent();
    }

    public function restore(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'board' => new BoardResource($this->boards->restore($request->user(), $id)),
        ]);
    }

    public function impact(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'impact' => $this->impact->forBoard($request->user(), $id),
        ]);
    }
}
