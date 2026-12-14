<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Card;
use App\Models\CardReviewState;
use App\Models\User;
use App\Services\GiteaReviewService;
use App\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CardReviewController extends Controller
{
    public function __construct(
        private readonly PermissionService $permissions,
        private readonly GiteaReviewService $reviews,
    ) {}

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $this->authorizeMember($request);
        $card = Card::query()->with('status:id,title,board_id')->findOrFail($id);
        $role = $this->permissions->requireMembership($user, $this->permissions->workspaceIdFromCard($card->id));

        return response()->json([
            'linked' => $this->reviews->isLinkedToGitea($card),
            'canOverride' => in_array($role, ['owner', 'admin'], true),
            'state' => $this->payload($this->reviews->stateFor($card)),
        ]);
    }

    public function sync(Request $request, string $id): JsonResponse
    {
        $user = $this->authorizeMember($request);
        $card = Card::query()->with('status:id,title,board_id')->findOrFail($id);
        $role = $this->permissions->requireMembership($user, $this->permissions->workspaceIdFromCard($card->id));

        if (! $this->reviews->isLinkedToGitea($card)) {
            throw new ApiException(422, 'Card belum tertaut ke issue/PR Gitea.');
        }

        $state = $this->reviews->syncCard($card);

        if ($state === null) {
            throw new ApiException(422, 'Card belum tertaut ke issue/PR Gitea.');
        }

        return response()->json([
            'linked' => true,
            'canOverride' => in_array($role, ['owner', 'admin'], true),
            'state' => $this->payload($state),
            'statusId' => $card->refresh()->status_id,
        ]);
    }

    public function override(Request $request, string $id): JsonResponse
    {
        $user = $this->authorizeMember($request);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ]);

        $reason = is_string($validated['reason'] ?? null) ? $validated['reason'] : '';
        $card = $this->reviews->override($user, $id, $reason);

        return response()->json([
            'statusId' => $card->status_id,
            'state' => $this->payload($this->reviews->stateFor($card)),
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

    /**
     * @return array<string, mixed>|null
     */
    private function payload(?CardReviewState $state): ?array
    {
        if ($state === null) {
            return null;
        }

        return [
            'verdict' => $state->verdict,
            'checksState' => $state->checks_state,
            'reviewsState' => $state->reviews_state,
            'approvals' => $state->approvals,
            'changeRequests' => $state->change_requests,
            'checkedAt' => $state->checked_at?->toJSON(),
            'checks' => is_array($state->details['checks'] ?? null) ? $state->details['checks'] : [],
            'reviewers' => is_array($state->details['reviewers'] ?? null) ? $state->details['reviewers'] : [],
        ];
    }
}
