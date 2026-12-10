<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DocResource;
use App\Services\DocService;
use App\Services\GiteaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class DocController extends Controller
{
    public function __construct(
        private readonly DocService $docs,
        private readonly GiteaService $gitea,
    ) {}

    public function tree(Request $request, string $workspaceId): JsonResponse
    {
        return response()->json([
            'docs' => $this->docs->listTree(
                $request->user(),
                $workspaceId,
                $request->query('includeDeleted') === 'true',
            ),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'doc' => new DocResource($this->docs->getById($request->user(), $id)),
        ]);
    }

    public function store(Request $request, string $workspaceId): JsonResponse
    {
        $data = $request->validate([
            'title' => ['nullable', 'string', 'min:1', 'max:200'],
            'content' => ['nullable', 'string'],
            'parentId' => ['nullable', 'string'],
        ]);

        $doc = $this->docs->create($request->user(), $workspaceId, $data);

        return response()->json(['doc' => new DocResource($doc)], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'title' => ['nullable', 'string', 'min:1', 'max:200'],
            'content' => ['nullable', 'string'],
            'parentId' => ['nullable', 'string'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);

        $doc = $this->docs->update($request->user(), $id, $data);

        return response()->json(['doc' => new DocResource($doc)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->docs->remove($request->user(), $id);

        return response()->noContent();
    }

    public function restore(Request $request, string $id): JsonResponse
    {
        $doc = $this->docs->restore($request->user(), $id);

        return response()->json(['doc' => new DocResource($doc)]);
    }

    public function pushToGitea(Request $request, string $id): JsonResponse
    {
        $doc = $this->docs->getById($request->user(), $id);
        $wikiPage = $this->gitea->pushDocToGiteaWiki($doc, $request->user());

        return response()->json(['wikiPage' => $wikiPage]);
    }

    public function search(Request $request, string $workspaceId): JsonResponse
    {
        return response()->json([
            'docs' => DocResource::collection(
                $this->docs->search($request->user(), $workspaceId, $request->query('q')),
            ),
        ]);
    }
}
