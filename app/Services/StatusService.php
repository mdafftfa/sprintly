<?php

namespace App\Services;

use App\Models\BoardStatus;
use App\Models\User;
use Illuminate\Support\Arr;

class StatusService
{
    public function __construct(private readonly PermissionService $permissions) {}

    public function create(User $user, string $boardId, string $title): BoardStatus
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $maxPosition = BoardStatus::query()->where('board_id', $boardId)->max('position');

        return BoardStatus::create([
            'title' => $title,
            'board_id' => $boardId,
            'position' => ($maxPosition ?? -1) + 1,
        ]);
    }

    /**
     * @param  array{title?: string|null, position?: int|null}  $data
     */
    public function update(User $user, string $statusId, array $data): BoardStatus
    {
        $workspaceId = $this->permissions->workspaceIdFromList($statusId);
        $this->permissions->requireMembership($user, $workspaceId);

        $status = BoardStatus::findOrFail($statusId);
        $status->update(Arr::only($data, ['title', 'position']));

        return $status->refresh();
    }

    public function remove(User $user, string $statusId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromList($statusId);

        // Hapus status = ikut menghapus semua card (cascade), setara hapus board.
        $this->permissions->requireAdmin($user, $workspaceId);

        BoardStatus::findOrFail($statusId)->delete();
    }
}
