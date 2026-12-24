<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\WorkspaceResource;
use App\Models\Workspace;
use App\Services\ArchiveService;
use App\Services\GiteaService;
use App\Services\ImpactService;
use App\Services\NotificationService;
use App\Services\PermissionService;
use App\Services\WorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class WorkspaceController extends Controller
{
    public function __construct(
        private readonly WorkspaceService $workspaces,
        private readonly PermissionService $permissions,
        private readonly ImpactService $impact,
        private readonly ArchiveService $archive,
        private readonly NotificationService $notifications,
        private readonly GiteaService $gitea,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'organization' => ['nullable', 'string', 'max:100'],
            'year' => ['nullable', 'integer', 'min:1970', 'max:2100'],
            'month' => ['nullable', 'integer', 'min:1', 'max:12'],
        ]);

        $workspaces = $this->workspaces->paginateForUser($request->user(), [
            'search' => $validated['search'] ?? null,
            'organization' => $validated['organization'] ?? null,
            'year' => isset($validated['year']) ? (int) $validated['year'] : null,
            'month' => isset($validated['month']) ? (int) $validated['month'] : null,
        ]);

        return response()->json([
            'workspaces' => WorkspaceResource::collection($workspaces->items()),
            'meta' => [
                'currentPage' => $workspaces->currentPage(),
                'lastPage' => $workspaces->lastPage(),
                'perPage' => $workspaces->perPage(),
                'total' => $workspaces->total(),
                'totalAll' => $this->workspaces->countAll(),
            ],
            'filters' => $this->workspaces->filterOptions(),
        ]);
    }

    public function syncGiteaRepos(Request $request): JsonResponse
    {
        return response()->json([
            'sync' => $this->workspaces->syncFromGiteaRepos($request->user()),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->permissions->requireMembership($request->user(), $id);

        return response()->json([
            'workspace' => new WorkspaceResource($this->workspaces->getWorkspaceOrThrow($id)),
        ]);
    }

    public function organizations(Request $request): JsonResponse
    {
        return response()->json([
            'organizations' => $this->workspaces->organizationsForUser($request->user()),
        ]);
    }

    public function organizationProfile(Request $request, string $organization): JsonResponse
    {
        return response()->json($this->workspaces->organizationProfile($organization));
    }

    public function profile(Request $request, string $id): JsonResponse
    {
        $this->permissions->requireMembership($request->user(), $id);

        $workspace = Workspace::query()
            ->with([
                'owner:id,name,email,avatar_url',
                'members' => fn ($query) => $query
                    ->where('status', 'accepted')
                    ->with('user:id,name,email,avatar_url,gitea_username')
                    ->orderBy('joined_at'),
            ])
            ->withCount(['boards', 'docs'])
            ->find($id);

        if ($workspace === null) {
            throw new ApiException(404, 'Workspace not found');
        }

        $repo = null;
        $repoStats = [
            'stars' => 0,
            'forks' => 0,
            'openIssues' => 0,
            'watchers' => 0,
        ];

        if (filled($workspace->gitea_repo_owner) && filled($workspace->gitea_repo_name)) {
            $repo = $this->gitea->getRepoSummary(
                (string) $workspace->gitea_repo_owner,
                (string) $workspace->gitea_repo_name,
                $request->user(),
            );

            if (is_array($repo)) {
                $repoStats = [
                    'stars' => (int) ($repo['stars_count'] ?? 0),
                    'forks' => (int) ($repo['forks_count'] ?? 0),
                    'openIssues' => (int) ($repo['open_issues_count'] ?? 0),
                    'watchers' => (int) ($repo['watchers_count'] ?? 0),
                ];
            }
        }

        $members = collect();

        if ($workspace->owner !== null) {
            $members->push([
                'id' => $workspace->owner->id,
                'name' => $workspace->owner->name,
                'email' => $workspace->owner->email,
                'avatarUrl' => $workspace->owner->avatar_url,
                'role' => 'owner',
                'joinedAt' => $workspace->created_at?->toJSON(),
            ]);
        }

        foreach ($workspace->members as $member) {
            if ($member->user_id === $workspace->owner_id || $member->user === null) {
                continue;
            }

            $members->push([
                'id' => $member->user->id,
                'name' => $member->user->name,
                'email' => $member->user->email,
                'avatarUrl' => $member->user->avatar_url,
                'role' => $member->role,
                'joinedAt' => $member->joined_at?->toJSON(),
            ]);
        }

        $members = $members
            ->sortBy(fn (array $member): int => $member['role'] === 'owner' ? 0 : 1)
            ->values();

        $organizationRepoCount = filled($workspace->gitea_repo_owner)
            ? Workspace::query()
                ->whereRaw('LOWER(gitea_repo_owner) = ?', [mb_strtolower((string) $workspace->gitea_repo_owner)])
                ->whereNotNull('gitea_repo_name')
                ->count()
            : 1;

        return response()->json([
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'description' => $workspace->description,
                'organization' => filled($workspace->gitea_repo_owner)
                    ? $workspace->gitea_repo_owner
                    : null,
                'organizationRepoCount' => $organizationRepoCount,
                'repo' => [
                    'owner' => $workspace->gitea_repo_owner,
                    'name' => $workspace->gitea_repo_name,
                    'fullName' => $workspace->gitea_repo_owner && $workspace->gitea_repo_name
                        ? "{$workspace->gitea_repo_owner}/{$workspace->gitea_repo_name}"
                        : null,
                    'url' => $workspace->gitea_repo_url,
                    'avatarUrl' => $workspace->gitea_repo_avatar_url,
                    'defaultBranch' => $workspace->gitea_default_branch,
                    'createdAt' => $workspace->gitea_repo_created_at?->toJSON(),
                    'private' => is_array($repo) ? (bool) ($repo['private'] ?? false) : null,
                    ...$repoStats,
                ],
                'boardsCount' => (int) $workspace->getAttribute('boards_count'),
                'docsCount' => (int) $workspace->getAttribute('docs_count'),
                'membersCount' => $members->count(),
                'createdAt' => $workspace->created_at?->toJSON(),
            ],
            'members' => $members,
        ]);
    }

    public function members(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'workspace' => new WorkspaceResource($this->workspaces->listMembers($request->user(), $id)),
        ]);
    }

    public function impact(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'impact' => $this->impact->forWorkspace($request->user(), $id),
        ]);
    }

    public function archive(Request $request, string $id): JsonResponse
    {
        return response()->json($this->archive->listForWorkspace($request->user(), $id));
    }

    public function connectGiteaRepo(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'owner' => ['required', 'string', 'max:255'],
            'repo' => ['required', 'string', 'max:255'],
        ]);

        $result = $this->workspaces->connectGiteaRepo(
            $request->user(),
            $id,
            $data['owner'],
            $data['repo'],
        );

        return response()->json([
            'workspace' => new WorkspaceResource($result['workspace']),
            'webhook' => $result['webhook'],
        ]);
    }

    public function disconnectGiteaRepo(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'workspace' => new WorkspaceResource(
                $this->workspaces->disconnectGiteaRepo($request->user(), $id),
            ),
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        return response()->json([
            'notifications' => NotificationResource::collection(
                $this->notifications->listForUser($request->user()),
            ),
        ]);
    }

    public function readNotification(Request $request, string $notificationId): Response
    {
        $this->notifications->markRead($request->user(), $notificationId);

        return response()->noContent();
    }
}
