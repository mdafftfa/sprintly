<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Doc;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class DocService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listTree(User $user, string $workspaceId, bool $includeDeleted = false): array
    {
        $this->permissions->requireMembership($user, $workspaceId);

        $docs = Doc::query()
            ->where('workspace_id', $workspaceId)
            ->when(! $includeDeleted, fn ($query) => $query->whereNull('deleted_at'))
            ->with('createdBy:id,name,avatar_url')
            ->orderBy('position')
            ->orderBy('title')
            ->get();

        $byId = [];
        foreach ($docs as $doc) {
            $byId[$doc->id] = [
                'id' => $doc->id,
                'title' => $doc->title,
                'parentId' => $doc->parent_id,
                'position' => $doc->position,
                'deletedAt' => $doc->deleted_at?->toJSON(),
                'updatedAt' => $doc->updated_at?->toJSON(),
                'createdBy' => $doc->createdBy !== null ? [
                    'id' => $doc->createdBy->id,
                    'name' => $doc->createdBy->name,
                    'avatarUrl' => $doc->createdBy->avatar_url,
                ] : null,
                'children' => [],
            ];
        }

        $roots = [];
        foreach ($byId as $id => $node) {
            if ($node['parentId'] !== null && isset($byId[$node['parentId']])) {
                $byId[$node['parentId']]['children'][] = &$byId[$id];
            } else {
                $roots[] = &$byId[$id];
            }
        }

        return $roots;
    }

    public function getById(User $user, string $docId): Doc
    {
        $doc = Doc::query()
            ->with(['createdBy:id,name,avatar_url', 'workspace:id,name'])
            ->find($docId);

        if ($doc === null || $doc->deleted_at !== null) {
            throw new ApiException(404, 'Doc not found');
        }

        $this->permissions->requireMembership($user, $doc->workspace_id);

        return $doc;
    }

    /**
     * @param  array{title?: string|null, content?: string|null, parentId?: string|null}  $data
     */
    public function create(User $user, string $workspaceId, array $data): Doc
    {
        $this->permissions->requireMembership($user, $workspaceId);

        $parentId = $data['parentId'] ?? null;

        if (! empty($parentId)) {
            $parent = Doc::find($parentId);
            if ($parent === null || $parent->workspace_id !== $workspaceId) {
                throw new ApiException(400, 'Parent doc tidak valid');
            }
        }

        $maxPosition = Doc::query()
            ->where('workspace_id', $workspaceId)
            ->where('parent_id', $parentId ?: null)
            ->max('position');

        return Doc::create([
            'workspace_id' => $workspaceId,
            'title' => $data['title'] ?? 'Untitled',
            'content' => $data['content'] ?? '',
            'parent_id' => $parentId ?: null,
            'position' => ($maxPosition ?? -1) + 1,
            'created_by_id' => $user->id,
        ]);
    }

    /**
     * @param  array{title?: string|null, content?: string|null, parentId?: string|null, position?: int|null}  $data
     */
    public function update(User $user, string $docId, array $data): Doc
    {
        $doc = Doc::find($docId);

        if ($doc === null || $doc->deleted_at !== null) {
            throw new ApiException(404, 'Doc not found');
        }

        $this->permissions->requireMembership($user, $doc->workspace_id);

        $patch = [];
        if (array_key_exists('title', $data)) {
            $patch['title'] = $data['title'];
        }
        if (array_key_exists('content', $data)) {
            $patch['content'] = $data['content'];
        }

        if (array_key_exists('parentId', $data) && $data['parentId'] !== $doc->parent_id) {
            $newParent = $data['parentId'] ?: null;

            if ($newParent === $docId) {
                throw new ApiException(400, 'Doc tidak bisa jadi parent dirinya sendiri');
            }

            if ($newParent !== null) {
                $parent = Doc::find($newParent);
                if ($parent === null || $parent->workspace_id !== $doc->workspace_id) {
                    throw new ApiException(400, 'Parent doc tidak valid');
                }
                if ($this->isDescendant($docId, $newParent)) {
                    throw new ApiException(400, 'Tidak bisa memindahkan doc ke bawah descendant-nya sendiri');
                }
            }

            $patch['parent_id'] = $newParent;
        }

        if (array_key_exists('position', $data)) {
            $patch['position'] = $data['position'];
        }

        $doc->update($patch);

        return $doc->refresh();
    }

    public function remove(User $user, string $docId): void
    {
        $doc = Doc::find($docId);

        if ($doc === null || $doc->deleted_at !== null) {
            throw new ApiException(404, 'Doc not found');
        }

        $this->permissions->requireMembership($user, $doc->workspace_id);

        $ids = [$docId, ...$this->collectDescendantIds($docId)];
        Doc::query()->whereIn('id', $ids)->update(['deleted_at' => Carbon::now()]);
    }

    public function restore(User $user, string $docId): Doc
    {
        $doc = Doc::find($docId);

        if ($doc === null || $doc->deleted_at === null) {
            throw new ApiException(404, 'Doc tidak ditemukan atau tidak terhapus');
        }

        $this->permissions->requireMembership($user, $doc->workspace_id);

        $ids = [$docId, ...$this->collectDescendantIds($docId, true)];
        Doc::query()->whereIn('id', $ids)->update(['deleted_at' => null]);

        return $doc->refresh();
    }

    /**
     * @return Collection<int, Doc>
     */
    public function search(User $user, string $workspaceId, ?string $query): Collection
    {
        $this->permissions->requireMembership($user, $workspaceId);

        $needle = trim((string) $query);
        if (mb_strlen($needle) < 2) {
            return collect();
        }

        return Doc::query()
            ->where('workspace_id', $workspaceId)
            ->whereNull('deleted_at')
            ->where(function ($builder) use ($needle): void {
                $builder->whereRaw('LOWER(title) LIKE ?', ['%'.mb_strtolower($needle).'%'])
                    ->orWhereRaw('LOWER(content) LIKE ?', ['%'.mb_strtolower($needle).'%']);
            })
            ->with('createdBy:id,name')
            ->orderByDesc('updated_at')
            ->limit(20)
            ->get();
    }

    private function isDescendant(string $rootId, string $candidateId): bool
    {
        $currentId = $candidateId;
        $visited = [];

        while ($currentId !== null) {
            if (isset($visited[$currentId])) {
                return false;
            }
            $visited[$currentId] = true;

            if ($currentId === $rootId) {
                return true;
            }

            $currentId = Doc::query()->whereKey($currentId)->value('parent_id');
        }

        return false;
    }

    /**
     * @return array<int, string>
     */
    private function collectDescendantIds(string $rootId, bool $includeDeleted = false): array
    {
        $docs = Doc::query()
            ->when(! $includeDeleted, fn ($query) => $query->whereNull('deleted_at'))
            ->get(['id', 'parent_id']);

        $byParent = [];
        foreach ($docs as $doc) {
            if ($doc->parent_id === null) {
                continue;
            }
            $byParent[$doc->parent_id][] = $doc->id;
        }

        $result = [];
        $stack = [$rootId];

        while ($stack !== []) {
            $current = array_pop($stack);
            foreach ($byParent[$current] ?? [] as $childId) {
                $result[] = $childId;
                $stack[] = $childId;
            }
        }

        return $result;
    }
}
