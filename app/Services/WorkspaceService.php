<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\CardLabel;
use App\Models\ChecklistItem;
use App\Models\Comment;
use App\Models\GiteaSetting;
use App\Models\Label;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class WorkspaceService
{
    private const PER_PAGE = 10;

    public function __construct(
        private readonly PermissionService $permissions,
        private readonly GiteaService $gitea,
    ) {}

    /**
     * Semua workspace (terbuka untuk semua pengguna). Role per workspace mengikuti
     * aturan PermissionService::role(): owner → owner, akun global ber-izin
     * `workspaces.manage` → admin, anggota eksplisit → perannya, selain itu member.
     *
     * @return Collection<int, Workspace>
     */
    public function listForUser(User $user): Collection
    {
        $roleByWorkspace = WorkspaceMember::query()
            ->where('user_id', $user->id)
            ->pluck('role', 'workspace_id');

        $workspaces = Workspace::query()
            ->withCount([
                'boards',
                'members',
                'boards as archived_boards_count' => fn ($boards) => $boards->whereNotNull('archived_at'),
            ])
            ->with([
                'boards' => fn ($boards) => $boards->withCount('statuses')->orderBy('created_at'),
                'owner:id,name',
            ])
            ->orderBy('created_at')
            ->get();

        $canManageAll = $user->hasPermission('workspaces.manage');

        $workspaces->each(function (Workspace $workspace) use ($user, $roleByWorkspace, $canManageAll): void {
            $workspace->role = match (true) {
                $workspace->owner_id === $user->id => 'owner',
                $canManageAll => 'admin',
                default => $roleByWorkspace[$workspace->id] ?? 'member',
            };
        });

        $this->withArchivedCardCounts($workspaces);

        return $workspaces;
    }

    /**
     * Daftar workspace untuk halaman workspace dengan pagination dan filter
     * server-side agar tetap ringan ketika data banyak.
     *
     * @param  array{search?: string|null, organization?: string|null, year?: int|null, month?: int|null}  $filters
     * @return LengthAwarePaginator<int, Workspace>
     */
    public function paginateForUser(User $user, array $filters = []): LengthAwarePaginator
    {
        $roleByWorkspace = WorkspaceMember::query()
            ->where('user_id', $user->id)
            ->pluck('role', 'workspace_id');

        $search = trim((string) ($filters['search'] ?? ''));
        $organization = $filters['organization'] ?? null;
        $year = $filters['year'] ?? null;
        $month = $filters['month'] ?? null;

        $workspaces = Workspace::query()
            ->withCount([
                'boards' => fn ($boards) => $boards->whereNull('archived_at'),
                'members',
                'boards as archived_boards_count' => fn ($boards) => $boards->whereNotNull('archived_at'),
            ])
            ->with([
                'boards' => fn ($boards) => $boards
                    ->whereNull('archived_at')
                    ->withCount('statuses')
                    ->orderBy('created_at'),
                'owner:id,name',
            ])
            ->when(
                $organization !== null && $organization !== '',
                fn ($query) => $query->where('gitea_repo_owner', $organization),
            )
            ->when(
                $year !== null,
                fn ($query) => $query->whereYear('gitea_repo_created_at', $year),
            )
            ->when(
                $month !== null,
                fn ($query) => $query->whereMonth('gitea_repo_created_at', $month),
            )
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';

                $query->where(function ($query) use ($like): void {
                    $query->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(gitea_repo_owner, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(gitea_repo_name, '')) LIKE ?", [$like])
                        ->orWhereHas('boards', function ($boards) use ($like): void {
                            $boards->whereNull('archived_at')
                                ->whereRaw('LOWER(title) LIKE ?', [$like]);
                        });
                });
            })
            ->orderBy('created_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE);

        $canManageAll = $user->hasPermission('workspaces.manage');

        $workspaces->getCollection()->each(function (Workspace $workspace) use ($user, $roleByWorkspace, $canManageAll, $search): void {
            $workspace->role = match (true) {
                $workspace->owner_id === $user->id => 'owner',
                $canManageAll => 'admin',
                default => $roleByWorkspace[$workspace->id] ?? 'member',
            };

            if ($search === '' || $this->workspaceMatchesSearch($workspace, $search)) {
                $workspace->setAttribute('matched_boards_only', false);

                return;
            }

            $workspace->setRelation(
                'boards',
                $workspace->boards
                    ->filter(fn (Board $board): bool => mb_stripos($board->title, $search) !== false)
                    ->values(),
            );
            $workspace->setAttribute('matched_boards_only', true);
        });

        $this->withArchivedCardCounts($workspaces->getCollection());

        return $workspaces;
    }

    /**
     * Opsi filter organisasi dan tahun untuk halaman workspace.
     *
     * @return array{organizations: array<int, string>, years: array<int, string>}
     */
    public function filterOptions(): array
    {
        $organizations = Workspace::query()
            ->whereNotNull('gitea_repo_owner')
            ->where('gitea_repo_owner', '<>', '')
            ->distinct()
            ->orderBy('gitea_repo_owner')
            ->pluck('gitea_repo_owner')
            ->map(fn ($value): string => (string) $value)
            ->values()
            ->all();

        $years = Workspace::query()
            ->whereNotNull('gitea_repo_created_at')
            ->pluck('gitea_repo_created_at')
            ->map(fn ($value): string => Carbon::parse((string) $value)->format('Y'))
            ->unique()
            ->sortDesc()
            ->values()
            ->all();

        return [
            'organizations' => $organizations,
            'years' => $years,
        ];
    }

    public function countAll(): int
    {
        return Workspace::query()->count();
    }

    private function workspaceMatchesSearch(Workspace $workspace, string $search): bool
    {
        foreach ([
            $workspace->name,
            $workspace->description,
            $workspace->gitea_repo_owner,
            $workspace->gitea_repo_name,
        ] as $value) {
            if ($value !== null && mb_stripos($value, $search) !== false) {
                return true;
            }
        }

        return false;
    }

    /**
     * Organisasi Gitea dikelompokkan dari workspace: jumlah repo dan daftar
     * anggota. Anggota yang ditampilkan hanya akun Admin/Member yang memenuhi
     * dua syarat: terdaftar di Sprintly dan menjadi anggota organisasi di Gitea.
     * Akun Superadmin tidak ditampilkan. Bila anggota organisasi Gitea tidak
     * dapat dibaca (akun bersama belum terhubung/API gagal), daftar jatuh ke
     * anggota workspace di database (tanpa Superadmin).
     *
     * @return array<int, array{name: string, repoCount: int, members: array<int, array{id: string, name: string, email: string|null, avatarUrl: string|null}>}>
     */
    public function organizationsForUser(User $user): array
    {
        $organizationWorkspaces = Workspace::query()
            ->with([
                'owner:id,name,email,avatar_url,gitea_username,role_id',
                'owner.role:id,name',
                'members' => fn ($query) => $query
                    ->where('status', 'accepted')
                    ->with('user:id,name,email,avatar_url,gitea_username,role_id', 'user.role:id,name'),
            ])
            ->orderBy('name')
            ->get();

        $lookup = $this->localUserLookup();

        return $organizationWorkspaces
            ->groupBy(fn (Workspace $workspace): string => filled($workspace->gitea_repo_owner)
                ? $workspace->gitea_repo_owner
                : 'Tanpa organisasi')
            ->map(fn ($group, string $name): array => [
                'name' => $name,
                'repoCount' => $group
                    ->filter(fn (Workspace $workspace): bool => filled($workspace->gitea_repo_name))
                    ->count(),
                'members' => $this->organizationMembers($name, $group, $lookup),
            ])
            ->values()
            ->all();
    }

    /**
     * Profil organisasi: hanya workspace yang sudah tersinkron dari repo
     * Gitea organisasi tersebut (bukan seluruh repo di Gitea).
     *
     * @return array{organization: array{name: string, repoCount: int, boardsCount: int, cardsCount: int, docsCount: int, membersCount: int, giteaUrl: string|null}, repos: array<int, array<string, mixed>>, members: array<int, array{id: string, name: string, email: string|null, avatarUrl: string|null}>}
     */
    public function organizationProfile(string $organization): array
    {
        $name = trim($organization);

        if ($name === '') {
            throw new ApiException(404, 'Organization not found');
        }

        $workspaces = Workspace::query()
            ->whereRaw('lower(gitea_repo_owner) = ?', [mb_strtolower($name)])
            ->with([
                'owner:id,name,email,avatar_url,gitea_username,role_id',
                'owner.role:id,name',
                'members' => fn ($query) => $query
                    ->where('status', 'accepted')
                    ->with('user:id,name,email,avatar_url,gitea_username,role_id', 'user.role:id,name'),
            ])
            ->withCount([
                'boards',
                'docs',
                'members' => fn ($query) => $query->where('status', 'accepted'),
            ])
            ->orderBy('name')
            ->get();

        if ($workspaces->isEmpty()) {
            throw new ApiException(404, 'Organization not found');
        }

        $cardCounts = Card::query()
            ->whereNull('cards.archived_at')
            ->join('statuses', 'cards.status_id', '=', 'statuses.id')
            ->join('boards', 'statuses.board_id', '=', 'boards.id')
            ->whereIn('boards.workspace_id', $workspaces->pluck('id')->all())
            ->selectRaw('boards.workspace_id as workspace_id, count(*) as aggregate')
            ->groupBy('boards.workspace_id')
            ->pluck('aggregate', 'workspace_id');

        $organizationName = (string) $workspaces->first()->gitea_repo_owner;

        $repos = $workspaces
            ->map(fn (Workspace $workspace): array => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'repoName' => $workspace->gitea_repo_name,
                'repoFullName' => filled($workspace->gitea_repo_owner) && filled($workspace->gitea_repo_name)
                    ? $workspace->gitea_repo_owner.'/'.$workspace->gitea_repo_name
                    : null,
                'repoUrl' => $workspace->gitea_repo_url,
                'repoAvatarUrl' => $workspace->gitea_repo_avatar_url,
                'defaultBranch' => $workspace->gitea_default_branch,
                'repoCreatedAt' => $workspace->gitea_repo_created_at?->toJSON(),
                'boardsCount' => (int) $workspace->getAttribute('boards_count'),
                'membersCount' => (int) $workspace->getAttribute('members_count'),
                'docsCount' => (int) $workspace->getAttribute('docs_count'),
                'cardsCount' => (int) ($cardCounts[$workspace->id] ?? 0),
            ])
            ->values()
            ->all();

        $members = $this->organizationMembers($organizationName, $workspaces, $this->localUserLookup());

        $boardsCount = array_sum(array_column($repos, 'boardsCount'));
        $cardsCount = array_sum(array_column($repos, 'cardsCount'));
        $docsCount = array_sum(array_column($repos, 'docsCount'));

        $baseUrl = config('taskmanager.gitea.base_url');

        return [
            'organization' => [
                'name' => $organizationName,
                'repoCount' => count($repos),
                'boardsCount' => $boardsCount,
                'cardsCount' => $cardsCount,
                'docsCount' => $docsCount,
                'membersCount' => count($members),
                'giteaUrl' => filled($baseUrl)
                    ? rtrim((string) $baseUrl, '/').'/'.$organizationName
                    : null,
            ],
            'repos' => $repos,
            'members' => $members,
        ];
    }

    /**
     * @return array{usersByGiteaLogin: Collection<string, User>, usersByEmail: Collection<string, User>}
     */
    private function localUserLookup(): array
    {
        $localUsers = User::query()
            ->with('role:id,name')
            ->get(['id', 'name', 'email', 'avatar_url', 'gitea_username', 'role_id'])
            ->filter(fn (User $member): bool => $member->role?->name !== 'super_admin');

        return [
            'usersByGiteaLogin' => $localUsers
                ->filter(fn (User $member): bool => filled($member->gitea_username))
                ->keyBy(fn (User $member): string => mb_strtolower((string) $member->gitea_username)),
            'usersByEmail' => $localUsers
                ->filter(fn (User $member): bool => filled($member->email))
                ->keyBy(fn (User $member): string => mb_strtolower((string) $member->email)),
        ];
    }

    /**
     * Anggota organisasi: hanya Admin/Member yang punya akun Sprintly. Bila
     * anggota organisasi Gitea tidak dapat dibaca, fallback ke anggota
     * workspace (tetap tanpa Superadmin).
     *
     * @param  Collection<int, Workspace>  $workspaces
     * @param  array{usersByGiteaLogin: Collection<string, User>, usersByEmail: Collection<string, User>}  $lookup
     * @return array<int, array{id: string, name: string, email: string|null, avatarUrl: string|null}>
     */
    private function organizationMembers(string $organization, Collection $workspaces, array $lookup): array
    {
        $memberPayload = fn (User $member): array => [
            'id' => $member->id,
            'name' => $member->name,
            'email' => $member->email,
            'avatarUrl' => $member->avatar_url,
        ];

        $giteaMembers = $organization === 'Tanpa organisasi'
            ? null
            : $this->gitea->listOrganizationMembers($organization);

        if ($giteaMembers === null) {
            return $workspaces->flatMap(fn (Workspace $workspace) => collect([$workspace->owner])
                ->merge($workspace->members->pluck('user'))
                ->filter())
                ->unique('id')
                ->reject(fn (User $member): bool => $member->role?->name === 'super_admin')
                ->map($memberPayload)
                ->sortBy(fn (array $member): string => mb_strtolower($member['name']))
                ->values()
                ->all();
        }

        $members = [];

        foreach ($giteaMembers as $giteaMember) {
            $email = $giteaMember['email'];

            /** @var User|null $localUser */
            $localUser = $lookup['usersByGiteaLogin']->get(mb_strtolower($giteaMember['login']))
                ?? ($email !== null ? $lookup['usersByEmail']->get(mb_strtolower($email)) : null);

            if (! $localUser instanceof User) {
                continue;
            }

            $members[$localUser->id] ??= $memberPayload($localUser);
        }

        return collect($members)
            ->sortBy(fn (array $member): string => mb_strtolower($member['name']))
            ->values()
            ->all();
    }

    /**
     * Lengkapi jumlah card terarsip per workspace (card arsip di board yang
     * masih aktif) sebagai atribut `archived_cards_count`.
     *
     * @param  Collection<int, Workspace>  $workspaces
     */
    private function withArchivedCardCounts(Collection $workspaces): void
    {
        if ($workspaces->isEmpty()) {
            return;
        }

        $counts = Card::query()
            ->whereNotNull('cards.archived_at')
            ->whereHas('status.board', fn ($query) => $query
                ->whereNull('boards.archived_at')
                ->whereIn('boards.workspace_id', $workspaces->pluck('id')->all()))
            ->join('statuses', 'cards.status_id', '=', 'statuses.id')
            ->join('boards', 'statuses.board_id', '=', 'boards.id')
            ->selectRaw('boards.workspace_id as workspace_id, count(*) as aggregate')
            ->groupBy('boards.workspace_id')
            ->pluck('aggregate', 'workspace_id');

        $workspaces->each(function (Workspace $workspace) use ($counts): void {
            $workspace->setAttribute(
                'archived_cards_count',
                (int) ($counts[$workspace->id] ?? 0),
            );
        });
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
            'gitea_default_branch' => is_string($repository['default_branch'] ?? null) && $repository['default_branch'] !== ''
                ? $repository['default_branch']
                : null,
            'gitea_repo_created_at' => is_string($repository['created_at'] ?? null) ? $repository['created_at'] : null,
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
     * @return array{created: int, existing: int, updated: int, deleted: int, total: int}
     */
    public function syncFromGiteaRepos(User $user): array
    {
        if (! $user->hasPermission('gitea.manage')) {
            throw new ApiException(403, 'Hanya admin atau superadmin yang bisa menyinkronkan repo Gitea.');
        }

        $organizations = GiteaSetting::query()->find(1)?->configuredOrganizations() ?? [];
        $gitea = app(GiteaService::class);

        if ($organizations === [] || ! $gitea->hasSharedAccount()) {
            return ['created' => 0, 'existing' => 0, 'updated' => 0, 'deleted' => 0, 'total' => 0];
        }

        // Semua organisasi wajib berhasil dibaca sebelum kita boleh menghapus
        // workspace. Kalau ada organisasi yang gagal (API error/izin), sync
        // hanya menambah/memperbarui tanpa menghapus apa pun.
        $reachableOrganizations = [];
        $allOrganizationsReadable = true;
        $repositories = collect();

        foreach ($organizations as $organization) {
            try {
                $repositories = $repositories->merge(
                    $gitea->listSharedOrganizationRepos($organization),
                );
                $reachableOrganizations[] = $organization;
            } catch (Throwable $exception) {
                $allOrganizationsReadable = false;
                Log::warning("Gagal membaca repo organisasi Gitea {$organization} saat sync: {$exception->getMessage()}");
            }
        }

        $repositories = $repositories->unique('fullName')->values();

        $created = 0;
        $existing = 0;
        $updated = 0;
        $deleted = 0;

        DB::transaction(function () use ($user, $repositories, $allOrganizationsReadable, &$created, &$existing, &$updated, &$deleted): void {
            $this->pruneMissingWorkspaces($repositories, $allOrganizationsReadable, $deleted);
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
                $defaultBranch = is_string($repository['defaultBranch'] ?? null) && $repository['defaultBranch'] !== ''
                    ? $repository['defaultBranch']
                    : null;
                $repoCreatedAt = is_string($repository['createdAt'] ?? null) ? $repository['createdAt'] : null;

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
                        'gitea_default_branch' => $defaultBranch,
                        'gitea_repo_created_at' => $repoCreatedAt,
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

                    $this->createDefaultBoard($workspace, $name);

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
                    || $workspace->gitea_default_branch !== $defaultBranch
                    || $workspace->gitea_repo_created_at?->toJSON() !== ($repoCreatedAt !== null ? Carbon::parse($repoCreatedAt)->toJSON() : null)
                ) {
                    $workspace->update([
                        'name' => $name,
                        'description' => $description,
                        'gitea_repo_url' => $repoUrl,
                        'gitea_repo_avatar_url' => $repoAvatar,
                        'gitea_default_branch' => $defaultBranch,
                        'gitea_repo_created_at' => $repoCreatedAt,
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
            'deleted' => $deleted,
            'total' => $repositories->count(),
        ];
    }

    /**
     * Hapus semua workspace yang tidak sinkron dengan repo Gitea, termasuk
     * workspace yang belum/tidak lagi terhubung ke repo mana pun.
     *
     * Aman: hanya berjalan kalau SEMUA organisasi berhasil dibaca, sehingga
     * gangguan API tidak memicu penghapusan massal. Board, status, card, doc,
     * dan membership ikut terhapus via cascade.
     *
     * @param  Collection<int, array<string, mixed>>  $repositories
     */
    private function pruneMissingWorkspaces(Collection $repositories, bool $allOrganizationsReadable, int &$deleted): void
    {
        if (! $allOrganizationsReadable) {
            return;
        }

        $remaining = $repositories
            ->map(fn (array $repository): string => (string) ($repository['fullName'] ?? ''))
            ->filter()
            ->flip();

        Workspace::query()
            ->get()
            ->each(function (Workspace $workspace) use ($remaining, &$deleted): void {
                $fullName = $workspace->gitea_repo_owner !== null && $workspace->gitea_repo_name !== null
                    ? $workspace->gitea_repo_owner.'/'.$workspace->gitea_repo_name
                    : null;

                if ($fullName !== null && $remaining->has($fullName)) {
                    return;
                }

                $workspace->delete();
                $deleted++;
            });
    }

    /**
     * Buat board awal beserta status default untuk workspace baru hasil sync.
     * Judul board mengikuti nama fitur (nama repo), mis. "Sprint 1 - Sprintly".
     */
    private function createDefaultBoard(Workspace $workspace, string $featureName): void
    {
        $featureName = trim($featureName);

        $board = Board::create([
            'title' => $featureName !== ''
                ? BoardService::DEFAULT_BOARD_TITLE.' - '.$featureName
                : BoardService::DEFAULT_BOARD_TITLE,
            'color' => BoardService::DEFAULT_BOARD_COLOR,
            'workspace_id' => $workspace->id,
        ]);

        $statuses = [];

        foreach (BoardService::DEFAULT_STATUSES as $position => $title) {
            $statuses[$title] = BoardStatus::create([
                'board_id' => $board->id,
                'title' => $title,
                'position' => $position,
            ]);
        }

        $labels = [];

        foreach (BoardService::DEFAULT_LABELS as $label) {
            $labels[$label['name']] = Label::create([
                'name' => $label['name'],
                'color' => $label['color'],
                'board_id' => $board->id,
            ]);
        }

        $nextPosition = [];

        foreach (BoardService::DEFAULT_CARDS as $template) {
            $status = $statuses[$template['status']];

            $position = $nextPosition[$status->id] ?? 0;
            $nextPosition[$status->id] = $position + 1;
            $isDone = mb_strtolower($status->title) === 'done';

            $card = Card::create([
                'title' => $template['title'],
                'description' => $template['description'],
                'status_id' => $status->id,
                'position' => $position,
                'priority' => $template['priority'],
                'is_done' => $isDone,
                'completed_at' => $isDone ? now() : null,
                'created_by_id' => $workspace->owner_id,
                'source' => 'manual',
                'creator_role' => 'owner',
            ]);

            foreach ($template['labels'] as $labelName) {
                CardLabel::create([
                    'card_id' => $card->id,
                    'label_id' => $labels[$labelName]->id,
                ]);
            }

            CardAssignee::create([
                'card_id' => $card->id,
                'user_id' => $workspace->owner_id,
            ]);

            foreach ($template['checklist'] as $index => $item) {
                ChecklistItem::create([
                    'card_id' => $card->id,
                    'content' => $item['content'],
                    'position' => $index,
                    'is_done' => $item['done'],
                ]);
            }

            Comment::create([
                'card_id' => $card->id,
                'user_id' => $workspace->owner_id,
                'content' => $template['comment'],
            ]);

            ActivityLog::create([
                'card_id' => $card->id,
                'user_id' => $workspace->owner_id,
                'action' => 'card_created',
                'metadata' => ['title' => $card->title, 'source' => 'template'],
            ]);
        }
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
}
