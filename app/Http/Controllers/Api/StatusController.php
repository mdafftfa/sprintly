<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BoardStatus\CreateStatusRequest;
use App\Http\Requests\BoardStatus\UpdateStatusRequest;
use App\Http\Resources\BoardStatusResource;
use App\Services\StatusService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StatusController extends Controller
{
    public function __construct(private readonly StatusService $statuses) {}

    public function store(CreateStatusRequest $request): JsonResponse
    {
        $data = $request->validated();

        $status = $this->statuses->create($request->user(), $data['boardId'], $data['title']);

        return response()->json(['status' => new BoardStatusResource($status)], 201);
    }

    public function update(UpdateStatusRequest $request, string $id): JsonResponse
    {
        $status = $this->statuses->update($request->user(), $id, $request->validated());

        return response()->json(['status' => new BoardStatusResource($status)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->statuses->remove($request->user(), $id);

        return response()->noContent();
    }
}
