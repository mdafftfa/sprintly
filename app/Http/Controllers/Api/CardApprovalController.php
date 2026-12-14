<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Card;
use App\Models\User;
use App\Services\CardApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CardApprovalController extends Controller
{
    public function __construct(private readonly CardApprovalService $approvals) {}

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $this->authorizeMember($request);
        $card = Card::query()->with('status:id,title,board_id')->findOrFail($id);

        return response()->json([
            'approval' => $this->approvals->summary($card, $user),
        ]);
    }

    public function vote(Request $request, string $id): JsonResponse
    {
        $user = $this->authorizeMember($request);

        $validated = $request->validate([
            'vote' => ['required', 'string', 'in:approve,reject'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $vote = (string) $validated['vote'];
        $note = isset($validated['note']) ? (string) $validated['note'] : null;

        $result = $this->approvals->castVote($user, $id, $vote, $note);

        return response()->json([
            'approval' => $result['summary'],
            'statusId' => $result['statusId'],
        ]);
    }

    private function authorizeMember(Request $request): User
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(401);
        }

        return $user;
    }
}
