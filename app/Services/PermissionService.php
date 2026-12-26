<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Board;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

class PermissionService
{
    /**
     * Peran akun di workspace: 'owner', 'admin', atau 'member'.
     *
     * Aturan (deterministik):
     * - Pemilik workspace (`owner_id`) → 'owner'.
     * - Akun dengan izin global `workspaces.manage` (Superadmin/Admin) → 'admin'.
     * - Anggota eksplisit → peran keanggotaannya.
     * - Selain itu → 'member': tetap boleh melihat & mengerjakan workspace
     *   (workspace terbuka), tetapi TIDAK boleh aksi merusak (arsip/hapus board,
     *   hubungkan repo, kelola label, hapus card).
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

        // Superadmin/Admin global bisa mengelola semua workspace.
        if ($user->hasPermission('workspaces.manage')) {
            return 'admin';
        }

        $membership = $workspace->members->first();

        if ($membership !== null) {
            return $membership->role;
        }

        // Workspace terbuka: user lain boleh bekerja sebagai 'member'.
        return 'member';
    }

    public function requireMembership(User $user, string $workspaceId): string
    {
        return $this->role($user, $workspaceId);
    }

    /**
     * Wajib anggota workspace sekaligus mencatat pengguna sebagai anggota
     * workspace saat ia berkontribusi (aksi tulis), kecuali sudah owner
     * atau sudah tercatat sebagai anggota.
     */
    public function requireContributor(User $user, string $workspaceId): string
    {
        $role = $this->requireMembership($user, $workspaceId);

        if ($role !== 'owner') {
            $this->recordMembership($user, $workspaceId, $role);
        }

        return $role;
    }

    private function recordMembership(User $user, string $workspaceId, string $role): void
    {
        $exists = WorkspaceMember::query()
            ->where('workspace_id', $workspaceId)
            ->where('user_id', $user->id)
            ->exists();

        if ($exists) {
            return;
        }

        try {
            WorkspaceMember::create([
                'workspace_id' => $workspaceId,
                'user_id' => $user->id,
                'role' => $role === 'admin' ? 'admin' : 'member',
                'status' => 'accepted',
                'joined_at' => now(),
            ]);
        } catch (QueryException) {
            // Sudah dibuat oleh request lain (unique workspace_id + user_id).
        }
    }

    public function requireAdmin(User $user, string $workspaceId): string
    {
        $role = $this->role($user, $workspaceId);

        if (! in_array($role, ['owner', 'admin'], true)) {
            throw new ApiException(403, 'Admin or owner access required');
        }

        return $role;
    }

    /**
     * Hapus/arsip card hanya oleh pembuat card atau Admin/Superadmin dengan
     * aturan kepemilikan peran pembuat:
     * - Pembuat card selalu boleh menghapus card miliknya.
     * - Card buatan Member: Admin/Superadmin boleh menghapus.
     * - Card buatan Admin: hanya Superadmin dan Admin pembuatnya.
     * - Card buatan Superadmin: hanya Superadmin pembuatnya.
     * - Card tanpa pembuat (mis. impor Gitea): Admin/Superadmin boleh.
     */
    public function canDeleteCard(User $user, Card $card): bool
    {
        if ($card->created_by_id !== null && $card->created_by_id === $user->id) {
            return true;
        }

        $actorRole = $user->role?->name;

        if (! in_array($actorRole, ['admin', 'super_admin'], true)) {
            return false;
        }

        $creator = $card->creator()->with('role')->first();

        if ($creator === null) {
            return true;
        }

        $creatorRole = $creator->role?->name;

        if ($actorRole === 'super_admin') {
            return $creatorRole !== 'super_admin';
        }

        return $creatorRole === null || $creatorRole === 'member';
    }

    public function requireCanDeleteCard(User $user, Card $card): void
    {
        if (! $this->canDeleteCard($user, $card)) {
            throw new ApiException(
                403,
                'Hanya pembuat card atau Admin/Superadmin yang berhak menghapus card ini.',
            );
        }
    }

    /**
     * Pembuat card adalah satu-satunya akun yang boleh menambah atau menghapus
     * assignee pada card tersebut.
     */
    public function isCardCreator(User $user, Card $card): bool
    {
        return $card->created_by_id !== null && $card->created_by_id === $user->id;
    }

    public function requireCardCreator(User $user, Card $card): void
    {
        if (! $this->isCardCreator($user, $card)) {
            throw new ApiException(
                403,
                'Hanya pembuat card yang dapat menambah atau menghapus assignee.',
            );
        }
    }

    public function isAdmin(User $user, string $workspaceId): bool
    {
        return in_array($this->role($user, $workspaceId), ['owner', 'admin'], true);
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

        if ($card === null) {
            throw new ApiException(404, 'Card not found');
        }

        return $this->workspaceIdFromBoard($card->status->board_id);
    }
}
