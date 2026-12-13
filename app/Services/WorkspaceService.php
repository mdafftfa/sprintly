<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\GiteaSetting;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class WorkspaceService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * Workspace yang di-own + workspace tempat user jadi member (tanpa duplikat).
     *
     * @return Collection<int, Workspace>
     */
    public function listForUser(User $user): Collection
    {
        $memberships = WorkspaceMember::query()
            ->where('user_id', $user->id)
            ->with([
                'workspace' => fn ($query) => $query
                    ->withCount(['boards', 'members'])
                    ->with([
                        'boards' => fn ($boards) => $boards->withCount('statuses')->orderBy('created_at'),
                        'owner:id,name',
                    ]),
            ])
            ->get();

        $owned = Workspace::query()
            ->where('owner_id', $user->id)
            ->withCount(['boards', 'members'])
            ->with([
                'boards' => fn ($boards) => $boards->withCount('statuses')->orderBy('created_at'),
                'owner:id,name',
            ])
            ->get();

        $ownedWorkspaces = $owned->map(function (Workspace $workspace): Workspace {
            $workspace->role = 'owner';

            return $workspace;
        });

        $memberWorkspaces = $memberships
            ->filter(fn (WorkspaceMember $member): bool => $member->workspace !== null)
            ->map(function (WorkspaceMember $member): Workspace {
                $workspace = $member->workspace;
                $workspace->role = $member->role;

                return $workspace;
            });

        return $ownedWorkspaces->concat($memberWorkspaces)->unique('id')->values();
    }

    /**
     * @return array{workspace: Workspace, webhook: array<string, mixed>}
     */
    public function connectGiteaRepo(User $user, string $workspaceId, string $owner, string $repo): array
    {
        $this->permissions->requireAdmin($user, $workspaceId);

        $organizations = GiteaSetting::query()->find(1)?->configuredOrganizations() ?? [];

        $organizationIsConfigured = collect($organizations)
            ->contains(fn (string $organization): bool => strcasecmp($owner, $organization) === 0);

        if (! $organizationIsConfigured) {
            throw new ApiException(422, 'Pilih repo dari salah satu organisasi Gitea yang dikonfigurasi Superadmin.');
        }

        $client = app(GiteaService::class)->clientForUser($user);

        $repository = $client->getRepo($owner, $repo);

        if ($repository === null) {
            throw new ApiException(400, "Repo {$owner}/{$repo} tidak ditemukan atau tidak bisa diakses dengan PAT kamu.");
        }

        $workspace = Workspace::findOrFail($workspaceId);
        $workspace->update([
            'gitea_repo_owner' => $owner,
            'gitea_repo_name' => $repo,
            'gitea_repo_url' => is_string($repository['html_url'] ?? null) ? $repository['html_url'] : null,
            'gitea_repo_avatar_url' => is_string($repository['avatar_url'] ?? null) && $repository['avatar_url'] !== ''
                ? $repository['avatar_url']
                : (is_string($repository['owner']['avatar_url'] ?? null) ? $repository['owner']['avatar_url'] : null),
        ]);

        $webhook = app(GiteaService::class)->ensureWebhookRegistered($client, $owner, $repo);

        return ['workspace' => $workspace->refresh(), 'webhook' => $webhook];
    }

    public function disconnectGiteaRepo(User $user, string $workspaceId): Workspace
    {
        $this->permissions->requireAdmin($user, $workspaceId);

        $workspace = Workspace::findOrFail($workspaceId);
        $workspace->update(['gitea_repo_owner' => null, 'gitea_repo_name' => null]);

        return $workspace->refresh();
    }

    /**
     * Sinkronkan seluruh repo Gitea (dari organisasi yang dikonfigurasi
     * Superadmin) menjadi workspace: satu repo = satu workspace. Aman
     * dijalankan berulang karena repo yang sudah punya workspace dilewati.
     * User yang menjalankan sync ditambahkan sebagai anggota agar
     * repo-workspace langsung terlihat olehnya.
     *
     * @return array{created: int, existing: int, updated: int, total: int}
     */
    public function syncFromGiteaRepos(User $user): array
    {
        if (! $user->hasPermission('gitea.manage')) {
            throw new ApiException(403, 'Hanya admin atau superadmin yang bisa menyinkronkan repo Gitea.');
        }

        $organizations = GiteaSetting::query()->find(1)?->configuredOrganizations() ?? [];
        $gitea = app(GiteaService::class);

        if ($organizations === [] || ! $gitea->hasSharedAccount()) {
            return ['created' => 0, 'existing' => 0, 'updated' => 0, 'total' => 0];
        }

        $repositories = collect($organizations)
            ->flatMap(fn (string $organization): array => $gitea->listSharedOrganizationRepos($organization))
            ->unique('fullName')
            ->values();

        $created = 0;
        $existing = 0;
        $updated = 0;

        DB::transaction(function () use ($user, $repositories, &$created, &$existing, &$updated): void {
            foreach ($repositories as $repository) {
                $fullName = (string) ($repository['fullName'] ?? '');

                if (! str_contains($fullName, '/')) {
                    continue;
                }

                [$owner, $repo] = explode('/', $fullName, 2);

                $name = trim((string) ($repository['name'] ?? ''));
                $name = $name !== '' ? $name : $repo;
                $description = $repository['description'] ?? null;
                $repoUrl = is_string($repository['url'] ?? null) ? $repository['url'] : null;
                $repoAvatar = is_string($repository['avatarUrl'] ?? null) ? $repository['avatarUrl'] : null;

                $workspace = Workspace::query()
                    ->where('gitea_repo_owner', $owner)
                    ->where('gitea_repo_name', $repo)
                    ->first();

                if ($workspace === null) {
                    $workspace = Workspace::create([
                        'name' => $name,
                        'description' => $description,
                        'owner_id' => $user->id,
                        'gitea_repo_owner' => $owner,
                        'gitea_repo_name' => $repo,
                        'gitea_repo_url' => $repoUrl,
                        'gitea_repo_avatar_url' => $repoAvatar,
                    ]);

                    WorkspaceMember::create([
                        'workspace_id' => $workspace->id,
                        'user_id' => $user->id,
                        'role' => 'owner',
                        'status' => 'accepted',
                        'joined_at' => now(),
                    ]);

                    $created++;

                    continue;
                }

                $existing++;

                // Nama, deskripsi, URL, dan avatar workspace selalu mengikuti
                // repo Gitea, termasuk untuk workspace yang sudah ada.
                if (
                    $workspace->name !== $name
                    || $workspace->description !== $description
                    || $workspace->gitea_repo_url !== $repoUrl
                    || $workspace->gitea_repo_avatar_url !== $repoAvatar
                ) {
                    $workspace->update([
                        'name' => $name,
                        'description' => $description,
                        'gitea_repo_url' => $repoUrl,
                        'gitea_repo_avatar_url' => $repoAvatar,
                    ]);
                    $updated++;
                }

                // Pastikan user yang sync bisa melihat workspace yang sudah ada.
                if ($workspace->owner_id === $user->id) {
                    continue;
                }

                $membership = WorkspaceMember::query()
                    ->where('workspace_id', $workspace->id)
                    ->where('user_id', $user->id)
                    ->first();

                if ($membership === null) {
                    WorkspaceMember::create([
                        'workspace_id' => $workspace->id,
                        'user_id' => $user->id,
                        'role' => $user->hasPermission('workspaces.manage') ? 'admin' : 'member',
                        'status' => 'accepted',
                        'joined_at' => now(),
                    ]);
                }
            }
        });

        return [
            'created' => $created,
            'existing' => $existing,
            'updated' => $updated,
            'total' => $repositories->count(),
        ];
    }

    public function getWorkspaceOrThrow(string $workspaceId): Workspace
    {
        $workspace = Workspace::query()
            ->with('owner:id,name,email')
            ->find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        return $workspace;
    }

    public function listMembers(User $user, string $workspaceId): Workspace
    {
        $this->permissions->requireMembership($user, $workspaceId);

        $workspace = Workspace::query()
            ->with([
                'owner:id,name,email,avatar_url',
                'members' => fn ($query) => $query
                    ->with('user:id,name,email,avatar_url')
                    ->orderBy('joined_at'),
            ])
            ->find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        // Owner ditampilkan terpisah lewat field `owner`, jangan sampai dobel.
        $workspace->setRelation(
            'members',
            $workspace->members
                ->reject(fn (WorkspaceMember $member): bool => $member->user_id === $workspace->owner_id)
                ->values(),
        );

        return $workspace;
    }

    /**
     * @return Collection<int, User>
     */
    public function searchInvitableUsers(User $user, string $workspaceId, ?string $query): Collection
    {
        $this->permissions->requireAdmin($user, $workspaceId);

        $term = trim((string) $query);

        if (mb_strlen($term) < 2) {
            return collect();
        }

        $workspace = Workspace::query()->with('members:id,workspace_id,user_id')->find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        $excluded = $workspace->members->pluck('user_id')->push($workspace->owner_id)->all();
        $pattern = '%'.mb_strtolower($term).'%';

        return User::query()
            ->whereNotIn('id', $excluded)
            ->whereRaw('LOWER(name) LIKE ? OR LOWER(email) LIKE ?', [$pattern, $pattern])
            ->orderBy('name')
            ->limit(8)
            ->get(['id', 'name', 'email', 'avatar_url']);
    }

    /**
     * @param  array{email: string, role?: string|null}  $data
     */
    public function inviteMember(User $user, string $workspaceId, array $data): WorkspaceMember
    {
        $this->permissions->requireAdmin($user, $workspaceId);

        $workspace = Workspace::find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        $targetUser = User::where('email', $data['email'])->first();

        if ($targetUser === null) {
            throw new ApiException(
                404,
                'User dengan email tersebut belum terdaftar. Minta dia register dulu, baru bisa diundang.',
            );
        }

        if ($targetUser->id === $workspace->owner_id) {
            throw new ApiException(409, 'User ini sudah menjadi owner workspace');
        }

        $existing = WorkspaceMember::query()
            ->where('workspace_id', $workspace->id)
            ->where('user_id', $targetUser->id)
            ->first();

        if ($existing !== null) {
            if ($existing->status === 'declined') {
                $existing->update([
                    'role' => $data['role'] ?? 'member',
                    'status' => 'pending',
                    'invited_by_id' => $user->id,
                    'joined_at' => now(),
                ]);

                return $existing->load('user:id,name,email,avatar_url');
            }

            throw new ApiException(
                409,
                $existing->status === 'pending'
                    ? 'User ini sudah diundang dan masih menunggu konfirmasi'
                    : 'User ini sudah menjadi member workspace',
            );
        }

        $member = WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'user_id' => $targetUser->id,
            'role' => $data['role'] ?? 'member',
            'status' => 'pending',
            'invited_by_id' => $user->id,
        ]);

        return $member->load('user:id,name,email,avatar_url');
    }

    /**
     * @return Collection<int, WorkspaceMember>
     */
    public function listMyPendingInvites(User $user): Collection
    {
        return WorkspaceMember::query()
            ->where('user_id', $user->id)
            ->where('status', 'pending')
            ->with([
                'workspace:id,name,description,owner_id',
                'workspace.owner:id,name',
            ])
            ->orderByDesc('joined_at')
            ->get();
    }

    public function acceptInvite(User $user, string $membershipId): WorkspaceMember
    {
        $membership = WorkspaceMember::query()
            ->with('workspace:id,name')
            ->find($membershipId);

        if ($membership === null || $membership->user_id !== $user->id) {
            throw new ApiException(404, 'Undangan tidak ditemukan');
        }

        if ($membership->status !== 'pending') {
            throw new ApiException(409, 'Undangan ini sudah diproses sebelumnya');
        }

        $membership->update(['status' => 'accepted']);

        return $membership->refresh()->load('workspace:id,name');
    }

    public function declineInvite(User $user, string $membershipId): void
    {
        $membership = WorkspaceMember::find($membershipId);

        if ($membership === null || $membership->user_id !== $user->id) {
            throw new ApiException(404, 'Undangan tidak ditemukan');
        }

        if ($membership->status !== 'pending') {
            throw new ApiException(409, 'Undangan ini sudah diproses sebelumnya');
        }

        $membership->delete();
    }

    /**
     * Owner/admin bisa keluarkan orang lain; anggota boleh keluar sendiri.
     */
    public function removeMember(User $user, string $workspaceId, string $targetUserId): void
    {
        $workspace = Workspace::find($workspaceId);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        if ($targetUserId === $workspace->owner_id) {
            throw new ApiException(403, 'Owner tidak bisa dikeluarkan dari workspace');
        }

        if ($user->id !== $targetUserId) {
            $this->permissions->requireAdmin($user, $workspaceId);
        } else {
            $this->permissions->requireMembership($user, $workspaceId);
        }

        $membership = WorkspaceMember::query()
            ->where('workspace_id', $workspaceId)
            ->where('user_id', $targetUserId)
            ->first();

        if ($membership === null) {
            throw new ApiException(404, 'Membership not found');
        }

        $membership->delete();
    }
}
