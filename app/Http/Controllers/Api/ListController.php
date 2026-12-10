<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BoardList\CreateListRequest;
use App\Http\Requests\BoardList\UpdateListRequest;
use App\Http\Resources\BoardListResource;
use App\Services\ListService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ListController extends Controller
{
    public function __construct(private readonly ListService $lists) {}

    public function store(CreateListRequest $request): JsonResponse
    {
        $data = $request->validated();

        $list = $this->lists->create($request->user(), $data['boardId'], $data['title']);

        return response()->json(['list' => new BoardListResource($list)], 201);
    }

    public function update(UpdateListRequest $request, string $id): JsonResponse
    {
        $list = $this->lists->update($request->user(), $id, $request->validated());

        return response()->json(['list' => new BoardListResource($list)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->lists->remove($request->user(), $id);

        return response()->noContent();
    }
}
