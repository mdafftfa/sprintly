<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Board;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;

class BoardService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return Collection<int, Board>
     */
    public function listByWorkspace(User $user, ?string $workspaceId): Collection
    {
        $this->permissions->requireMembership($user, (string) $workspaceId);

        return Board::query()
            ->where('workspace_id', $workspaceId)
            ->whereNull('archived_at')
            ->withCount('lists')
            ->orderBy('created_at')
            ->get();
    }

    /**
     * @param  array{title: string, color?: string|null}  $data
     */
    public function create(User $user, string $workspaceId, array $data): Board
    {
        $this->permissions->requireMembership($user, $workspaceId);

        return Board::create([
            'title' => $data['title'],
            'color' => $data['color'] ?? '#3b82f6',
            'workspace_id' => $workspaceId,
        ]);
    }

    public function getById(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $board = Board::query()
            ->with([
                'workspace:id,gitea_repo_owner,gitea_repo_name',
                'labels',
                'lists' => fn ($query) => $query->orderBy('position'),
                'lists.cards' => fn ($query) => $query
                    ->whereNull('archived_at')
                    ->orderBy('position')
                    ->withCount(['comments', 'giteaLinks']),
                'lists.cards.labels.label',
                'lists.cards.assignees.user:id,name,avatar_url',
                'lists.cards.checklistItems',
            ])
            ->find($boardId);

        if ($board === null || $board->archived_at !== null) {
            throw new ApiException(404, 'Board not found');
        }

        return $board;
    }

    /**
     * @param  array{title?: string|null, color?: string|null}  $data
     */
    public function update(User $user, string $boardId, array $data): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(Arr::only($data, ['title', 'color']));

        return $board->refresh();
    }

    public function archive(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(['archived_at' => now()]);

        return $board->refresh();
    }

    public function restore(User $user, string $boardId): Board
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        $board = Board::findOrFail($boardId);
        $board->update(['archived_at' => null]);

        return $board->refresh();
    }

    public function remove(User $user, string $boardId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        Board::findOrFail($boardId)->delete();
    }
}
