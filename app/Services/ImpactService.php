<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Board;
use App\Models\BoardList;
use App\Models\Card;
use App\Models\GiteaLink;
use App\Models\ListChecklistItem;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Database\Eloquent\Builder;

class ImpactService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return array<string, mixed>
     */
    public function forWorkspace(User $user, string $workspaceId): array
    {
        $this->permissions->requireAdmin($user, $workspaceId);

        $workspace = Workspace::query()->find($workspaceId, ['id', 'gitea_repo_owner', 'gitea_repo_name']);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        $listFilter = fn (Builder $query) => $query->whereHas('board', fn ($q) => $q->where('workspace_id', $workspaceId));

        return [
            'boards' => Board::query()->where('workspace_id', $workspaceId)->count(),
            'lists' => BoardList::query()->whereHas('board', fn ($q) => $q->where('workspace_id', $workspaceId))->count(),
            'cards' => Card::query()->whereHas('list', fn ($q) => $q->whereHas('board', fn ($b) => $b->where('workspace_id', $workspaceId)))->count(),
            'members' => WorkspaceMember::query()->where('workspace_id', $workspaceId)->count(),
            'linkedIssues' => GiteaLink::query()->whereHas('card.list.board', fn ($q) => $q->where('workspace_id', $workspaceId))->count(),
            'linkedChecklistItems' => ListChecklistItem::query()
                ->whereHas('list.board', fn ($q) => $q->where('workspace_id', $workspaceId))
                ->whereNotNull('gitea_issue_id')
                ->count(),
            'giteaRepo' => $workspace->gitea_repo_owner !== null
                ? $workspace->gitea_repo_owner.'/'.$workspace->gitea_repo_name
                : null,
        ];
    }

    /**
     * @return array<string, int>
     */
    public function forBoard(User $user, string $boardId): array
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        return [
            'lists' => BoardList::query()->where('board_id', $boardId)->count(),
            'cards' => Card::query()
                ->whereNull('archived_at')
                ->whereHas('list', fn ($q) => $q->where('board_id', $boardId))
                ->count(),
            'linkedIssues' => GiteaLink::query()
                ->whereHas('card.list', fn ($q) => $q->where('board_id', $boardId))
                ->count(),
            'linkedChecklistItems' => ListChecklistItem::query()
                ->whereHas('list', fn ($q) => $q->where('board_id', $boardId))
                ->whereNotNull('gitea_issue_id')
                ->count(),
        ];
    }

    /**
     * @return array<string, int>
     */
    public function forUserGitea(User $user): array
    {
        $workspaces = Workspace::query()
            ->where(function ($query) use ($user): void {
                $query->where('owner_id', $user->id)
                    ->orWhereHas('members', fn ($q) => $q->where('user_id', $user->id)->where('status', 'accepted'));
            })
            ->get(['id', 'gitea_repo_owner']);

        $workspaceIds = $workspaces->pluck('id')->all();

        return [
            'linkedIssues' => GiteaLink::query()
                ->whereHas('card.list.board', fn ($q) => $q->whereIn('workspace_id', $workspaceIds))
                ->count(),
            'linkedChecklistItems' => ListChecklistItem::query()
                ->whereHas('list.board', fn ($q) => $q->whereIn('workspace_id', $workspaceIds))
                ->whereNotNull('gitea_issue_id')
                ->count(),
            'workspacesWithRepo' => $workspaces->whereNotNull('gitea_repo_owner')->count(),
        ];
    }
}
