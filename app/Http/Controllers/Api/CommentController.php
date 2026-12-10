<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Comment\CreateCommentRequest;
use App\Http\Resources\CommentResource;
use App\Services\CommentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CommentController extends Controller
{
    public function __construct(private readonly CommentService $comments) {}

    public function index(Request $request, string $cardId): JsonResponse
    {
        return response()->json([
            'comments' => CommentResource::collection(
                $this->comments->listByCard($request->user(), $cardId),
            ),
        ]);
    }

    public function store(CreateCommentRequest $request, string $cardId): JsonResponse
    {
        $comment = $this->comments->create(
            $request->user(),
            $cardId,
            $request->validated()['content'],
        );

        return response()->json(['comment' => new CommentResource($comment)], 201);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->comments->remove($request->user(), $id);

        return response()->noContent();
    }
}
