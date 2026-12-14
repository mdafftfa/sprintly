<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Label\CreateLabelRequest;
use App\Http\Requests\Label\UpdateLabelRequest;
use App\Http\Resources\LabelResource;
use App\Services\LabelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class LabelController extends Controller
{
    public function __construct(private readonly LabelService $labels) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'labels' => LabelResource::collection(
                $this->labels->listByBoard($request->user(), $request->query('boardId')),
            ),
        ]);
    }

    public function store(CreateLabelRequest $request): JsonResponse
    {
        $data = $request->payload();

        $label = $this->labels->create($request->user(), $data['boardId'], [
            'name' => $data['name'],
            'color' => $data['color'],
        ]);

        return response()->json(['label' => new LabelResource($label)], 201);
    }

    public function update(UpdateLabelRequest $request, string $id): JsonResponse
    {
        $label = $this->labels->update($request->user(), $id, $request->validated());

        return response()->json(['label' => new LabelResource($label)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->labels->remove($request->user(), $id);

        return response()->noContent();
    }
}
