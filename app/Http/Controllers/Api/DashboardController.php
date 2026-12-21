<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\Card;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Services\GiteaService;
use App\Services\WorkspaceService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function __construct(
        private readonly GiteaService $gitea,
        private readonly WorkspaceService $workspaces,
    ) {}

    public function superAdmin(Request $request): JsonResponse
    {
        $this->authorizeSuperAdmin($request);

        return response()->json([
            'overview' => [
                'totalUsers' => User::query()->count(),
                'totalWorkspaces' => Workspace::query()->count(),
                'activeBoards' => Board::query()->active()->count(),
                'activeCards' => Card::query()
                    ->active()
                    ->whereHas('status.board', fn (Builder $query): Builder => $query->whereNull('archived_at'))
                    ->count(),
            ],
            'roles' => Role::query()
                ->select(['id', 'name', 'label'])
                ->withCount('users')
                ->with([
                    'users' => function (HasMany $query): void {
                        $query
                            ->select(['id', 'name', 'email', 'role_id'])
                            ->orderBy('name')
                            ->orderBy('email');
                    },
                ])
                ->orderBy('name')
                ->get()
                ->map(fn (Role $role): array => [
                    'name' => $role->name,
                    'label' => $role->label,
                    'users' => (int) $role->getAttribute('users_count'),
                    'members' => $role->users
                        ->map(fn (User $user): array => [
                            'id' => $user->id,
                            'name' => $user->name,
                            'email' => $user->email,
                        ])
                        ->values(),
                ])
                ->values(),
        ]);
    }

    public function superAdminGitea(Request $request): JsonResponse
    {
        $this->authorizeSuperAdmin($request);
        $setting = GiteaSetting::query()->find(1);
        $selectedOrganizations = $setting?->configuredOrganizations() ?? [];
        $connected = $this->gitea->hasSharedAccount();
        $repositories = [];

        if ($connected) {
            foreach ($selectedOrganizations as $organization) {
                $repositories = [
                    ...$repositories,
                    ...$this->gitea->listSharedOrganizationRepos($organization),
                ];
            }
        }

        return response()->json([
            'connected' => $connected,
            'giteaUsername' => $connected ? $this->gitea->sharedAccountUsername() : null,
            'organization' => $selectedOrganizations[0] ?? null,
            'selectedOrganizations' => $selectedOrganizations,
            'organizations' => $connected ? $this->gitea->listSharedOrganizations() : [],
            'repositories' => collect($repositories)->unique('fullName')->values(),
        ]);
    }

    public function superAdminGiteaStatus(Request $request): JsonResponse
    {
        $this->authorizeSuperAdmin($request);
        $setting = GiteaSetting::query()->find(1);
        $connected = $this->gitea->hasSharedAccount();

        return response()->json([
            'connected' => $connected,
            'giteaUsername' => $connected ? $setting?->gitea_username : null,
        ]);
    }

    public function updateSuperAdminGitea(Request $request): JsonResponse
    {
        $this->authorizeSuperAdmin($request);
        $data = $request->validate([
            'organizations' => ['required', 'array', 'min:1'],
            'organizations.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
        ]);

        abort_unless($this->gitea->hasSharedAccount(), 409, 'Akun Gitea Superadmin belum terhubung.');

        $availableOrganizations = $this->gitea->listSharedOrganizations();
        $requestedOrganizations = $data['organizations'];
        $selectedOrganizations = collect(is_array($requestedOrganizations) ? $requestedOrganizations : [])
            ->filter(fn ($login): bool => is_string($login))
            ->map(function (string $login) use ($availableOrganizations): ?string {
                $organization = collect($availableOrganizations)->first(
                    fn (array $available): bool => strcasecmp($available['login'], $login) === 0,
                );

                return $organization['login'] ?? null;
            });

        if ($selectedOrganizations->contains(null)) {
            return response()->json([
                'error' => 'Satu atau beberapa organisasi tidak dapat diakses akun Gitea superadmin.',
            ], 422);
        }

        $setting = GiteaSetting::query()->find(1);

        if ($setting === null) {
            $setting = new GiteaSetting;
            $setting->id = 1;
        }

        $setting->organization = $selectedOrganizations->first();
        $setting->organizations = $selectedOrganizations->all();
        $setting->save();

        return response()->json([
            'organization' => $setting->organization,
            'organizations' => $setting->configuredOrganizations(),
        ]);
    }

    public function disconnectSuperAdminGitea(Request $request): JsonResponse
    {
        $user = $this->authorizeSuperAdmin($request);
        $setting = GiteaSetting::query()->find(1);

        if ($setting !== null) {
            $setting->forceFill([
                'gitea_oauth_id' => null,
                'gitea_username' => null,
                'gitea_oauth_access_token' => null,
                'gitea_oauth_refresh_token' => null,
                'gitea_oauth_expires_at' => null,
            ])->save();
        }

        $user->forceFill([
            'gitea_oauth_access_token' => null,
            'gitea_oauth_refresh_token' => null,
            'gitea_oauth_expires_at' => null,
        ])->save();

        return response()->json(['connected' => false]);
    }

    public function member(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User && $user->role?->name === 'member',
            403,
            'Member access required',
        );

        $myCards = Card::query()
            ->active()
            ->where(function (Builder $query) use ($user): void {
                $query
                    ->whereHas('assignees', fn (Builder $assigneeQuery): Builder => $assigneeQuery->where('user_id', $user->id))
                    ->orWhere('created_by_id', $user->id);
            })
            ->whereHas('status.board', fn (Builder $query): Builder => $query->whereNull('archived_at'))
            ->whereHas('status.board.workspace', function (Builder $query) use ($user): void {
                $query->where(function (Builder $workspaceQuery) use ($user): void {
                    $workspaceQuery
                        ->where('owner_id', $user->id)
                        ->orWhereHas(
                            'members',
                            fn (Builder $memberQuery): Builder => $memberQuery->where('user_id', $user->id),
                        );
                });
            });

        $tasks = (clone $myCards)
            ->where('is_done', false)
            ->with([
                'status:id,title,board_id',
                'status.board:id,title,workspace_id',
                'status.board.workspace:id,name',
            ])
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        $workspaceIds = Workspace::query()->pluck('id')->all();

        return response()->json([
            'stats' => [
                'total' => (clone $myCards)->count(),
                'open' => (clone $myCards)->where('is_done', false)->count(),
                'completed' => (clone $myCards)->where('is_done', true)->count(),
                'overdue' => (clone $myCards)
                    ->where('is_done', false)
                    ->whereDate('due_date', '<', today()->toDateString())
                    ->count(),
            ],
            'tasks' => $tasks->map(fn (Card $card): array => [
                'id' => $card->id,
                'title' => $card->title,
                'priority' => $card->priority,
                'dueDate' => $card->due_date === null
                    ? null
                    : Carbon::parse($card->due_date)->toJSON(),
                'status' => [
                    'title' => $card->status->title,
                ],
                'board' => [
                    'id' => $card->status->board->id,
                    'title' => $card->status->board->title,
                ],
                'workspace' => [
                    'id' => $card->status->board->workspace->id,
                    'name' => $card->status->board->workspace->name,
                ],
            ])->values(),
            'activities' => ActivityLogResource::collection(
                $this->recentActivities($workspaceIds, 10),
            ),
        ]);
    }

    public function admin(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User && $user->hasPermission('workspaces.manage'),
            403,
            'Admin access required',
        );

        $workspaces = $this->workspaces->listForUser($user);
        $workspaceIds = $workspaces->pluck('id')->all();

        $organizations = $this->workspaces->organizationsForUser($user);

        return response()->json([
            'workspaces' => $workspaces
                ->map(fn (Workspace $workspace): array => [
                    'id' => $workspace->id,
                    'name' => $workspace->name,
                    'repo' => $workspace->gitea_repo_owner
                        ? "{$workspace->gitea_repo_owner}/{$workspace->gitea_repo_name}"
                        : null,
                    'repoUrl' => $workspace->gitea_repo_url,
                    'repoAvatarUrl' => $workspace->gitea_repo_avatar_url,
                    'boards' => (int) $workspace->getAttribute('boards_count'),
                    'members' => (int) $workspace->getAttribute('members_count'),
                ])
                ->values(),
            'boards' => Board::query()
                ->active()
                ->whereIn('workspace_id', $workspaceIds)
                ->with('workspace:id,name')
                ->withCount('statuses')
                ->orderBy('title')
                ->get()
                ->map(fn (Board $board): array => [
                    'id' => $board->id,
                    'title' => $board->title,
                    'workspaceId' => $board->workspace_id,
                    'workspaceName' => $board->workspace->name,
                    'statuses' => (int) $board->getAttribute('statuses_count'),
                ])
                ->values(),
            'members' => WorkspaceMember::query()
                ->whereIn('workspace_id', $workspaceIds)
                ->where('role', 'member')
                ->with('user:id,name,email')
                ->get()
                ->pluck('user')
                ->filter()
                ->unique('id')
                ->values()
                ->map(fn (User $member): array => [
                    'id' => $member->id,
                    'name' => $member->name,
                    'email' => $member->email,
                    'avatarUrl' => $member->avatar_url,
                ]),
            'organizations' => $organizations,
            'activities' => ActivityLogResource::collection(
                $this->recentActivities($workspaceIds, 20),
            ),
        ]);
    }

    /**
     * @param  array<int, string>  $workspaceIds
     * @return Collection<int, ActivityLog>
     */
    private function recentActivities(array $workspaceIds, int $limit): Collection
    {
        return ActivityLog::query()
            ->whereNotNull('card_id')
            ->whereHas('card.status.board', fn (Builder $query): Builder => $query
                ->whereIn('workspace_id', $workspaceIds))
            ->with([
                'user:id,name,avatar_url',
                'card:id,title,status_id',
                'card.status:id,title,board_id',
                'card.status.board:id,title,workspace_id',
                'card.status.board.workspace:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();
    }

    private function authorizeSuperAdmin(Request $request): User
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User && $user->role?->name === 'super_admin',
            403,
            'Super admin access required',
        );

        return $user;
    }
}
