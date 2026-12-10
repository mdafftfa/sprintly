<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Label;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;

class LabelService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return Collection<int, Label>
     */
    public function listByBoard(User $user, ?string $boardId): Collection
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard((string) $boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return Label::query()->where('board_id', $boardId)->get();
    }

    /**
     * @param  array{name: string, color: string}  $data
     */
    public function create(User $user, string $boardId, array $data): Label
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireAdmin($user, $workspaceId);

        return Label::create([
            'name' => $data['name'],
            'color' => $data['color'],
            'board_id' => $boardId,
        ]);
    }

    /**
     * @param  array{name?: string|null, color?: string|null}  $data
     */
    public function update(User $user, string $labelId, array $data): Label
    {
        $label = $this->findOrFail($labelId);
        $workspaceId = $this->permissions->workspaceIdFromBoard($label->board_id);
        $this->permissions->requireAdmin($user, $workspaceId);

        $label->update(Arr::only($data, ['name', 'color']));

        return $label->refresh();
    }

    public function remove(User $user, string $labelId): void
    {
        $label = $this->findOrFail($labelId);
        $workspaceId = $this->permissions->workspaceIdFromBoard($label->board_id);
        $this->permissions->requireAdmin($user, $workspaceId);

        $label->delete();
    }

    private function findOrFail(string $labelId): Label
    {
        $label = Label::find($labelId);

        if ($label === null) {
            throw new ApiException(404, 'Label not found');
        }

        return $label;
    }
}
