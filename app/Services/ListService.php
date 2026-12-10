<?php

namespace App\Services;

use App\Models\BoardList;
use App\Models\User;
use Illuminate\Support\Arr;

class ListService
{
    public function __construct(private readonly PermissionService $permissions) {}

    public function create(User $user, string $boardId, string $title): BoardList
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $maxPosition = BoardList::query()->where('board_id', $boardId)->max('position');

        return BoardList::create([
            'title' => $title,
            'board_id' => $boardId,
            'position' => ($maxPosition ?? -1) + 1,
        ]);
    }

    /**
     * @param  array{title?: string|null, position?: int|null}  $data
     */
    public function update(User $user, string $listId, array $data): BoardList
    {
        $workspaceId = $this->permissions->workspaceIdFromList($listId);
        $this->permissions->requireMembership($user, $workspaceId);

        $list = BoardList::findOrFail($listId);
        $list->update(Arr::only($data, ['title', 'position']));

        return $list->refresh();
    }

    public function remove(User $user, string $listId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromList($listId);

        // Hapus list = ikut menghapus semua card (cascade), setara hapus board.
        $this->permissions->requireAdmin($user, $workspaceId);

        BoardList::findOrFail($listId)->delete();
    }
}
