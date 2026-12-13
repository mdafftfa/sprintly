<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Board;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;

class PermissionService
{
    /**
     * Peran akun di workspace: 'owner', 'admin', atau 'member'.
     * Melempar 403 kalau bukan anggota workspace.
     */
    public function role(User $user, string $workspaceId): string
    {
        $workspace = Workspace::query()
            ->with(['members' => fn ($query) => $query->where('user_id', $user->id)])
            ->find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        if ($workspace->owner_id === $user->id) {
            return 'owner';
        }

        $membership = $workspace->members->first();

        if ($membership === null) {
            throw new ApiException(403, 'You are not a member of this workspace');
        }

        return $membership->role;
    }

    public function requireMembership(User $user, string $workspaceId): string
    {
        return $this->role($user, $workspaceId);
    }

    public function requireAdmin(User $user, string $workspaceId): string
    {
        $role = $this->role($user, $workspaceId);

        if (! in_array($role, ['owner', 'admin'], true)) {
            throw new ApiException(403, 'Admin or owner access required');
        }

        return $role;
    }

    public function workspaceIdFromBoard(string $boardId): string
    {
        $board = Board::query()->select('id', 'workspace_id')->find($boardId);

        if ($board === null) {
            throw new ApiException(404, 'Board not found');
        }

        return $board->workspace_id;
    }

    public function workspaceIdFromList(string $statusId): string
    {
        $status = DB::table('statuses')->where('id', $statusId)->first(['board_id']);

        if ($status === null) {
            throw new ApiException(404, 'Status not found');
        }

        return $this->workspaceIdFromBoard($status->board_id);
    }

    public function workspaceIdFromCard(string $cardId): string
    {
        $card = Card::query()->with('status:id,board_id')->find($cardId);

        if ($card === null || $card->status === null) {
            throw new ApiException(404, 'Card not found');
        }

        return $this->workspaceIdFromBoard($card->status->board_id);
    }
}
