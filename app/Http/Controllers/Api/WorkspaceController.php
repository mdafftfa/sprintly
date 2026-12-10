<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\CreateWorkspaceRequest;
use App\Http\Requests\Workspace\InviteMemberRequest;
use App\Http\Requests\Workspace\UpdateWorkspaceRequest;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\UserResource;
use App\Http\Resources\WorkspaceMemberResource;
use App\Http\Resources\WorkspaceResource;
use App\Services\ArchiveService;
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
    ) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'workspaces' => WorkspaceResource::collection(
                $this->workspaces->listForUser($request->user()),
            ),
        ]);
    }

    public function store(CreateWorkspaceRequest $request): JsonResponse
    {
        $workspace = $this->workspaces->create($request->user(), $request->validated());

        return response()->json(['workspace' => new WorkspaceResource($workspace)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->permissions->requireMembership($request->user(), $id);

        return response()->json([
            'workspace' => new WorkspaceResource($this->workspaces->getWorkspaceOrThrow($id)),
        ]);
    }

    public function update(UpdateWorkspaceRequest $request, string $id): JsonResponse
    {
        $workspace = $this->workspaces->update($request->user(), $id, $request->validated());

        return response()->json(['workspace' => new WorkspaceResource($workspace)]);
    }

    public function destroy(Request $request, string $id): Response
    {
        $this->workspaces->remove($request->user(), $id);

        return response()->noContent();
    }

    public function members(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'workspace' => new WorkspaceResource($this->workspaces->listMembers($request->user(), $id)),
        ]);
    }

    public function searchUsers(Request $request, string $id): JsonResponse
    {
        $users = $this->workspaces->searchInvitableUsers(
            $request->user(),
            $id,
            $request->query('q'),
        );

        return response()->json(['users' => UserResource::collection($users)]);
    }

    public function inviteMember(InviteMemberRequest $request, string $id): JsonResponse
    {
        $member = $this->workspaces->inviteMember($request->user(), $id, $request->validated());

        return response()->json(['member' => new WorkspaceMemberResource($member)], 201);
    }

    public function removeMember(Request $request, string $id, string $userId): Response
    {
        $this->workspaces->removeMember($request->user(), $id, $userId);

        return response()->noContent();
    }

    public function myInvites(Request $request): JsonResponse
    {
        return response()->json([
            'invites' => WorkspaceMemberResource::collection(
                $this->workspaces->listMyPendingInvites($request->user()),
            ),
        ]);
    }

    public function acceptInvite(Request $request, string $membershipId): JsonResponse
    {
        $membership = $this->workspaces->acceptInvite($request->user(), $membershipId);

        return response()->json(['membership' => new WorkspaceMemberResource($membership)]);
    }

    public function declineInvite(Request $request, string $membershipId): Response
    {
        $this->workspaces->declineInvite($request->user(), $membershipId);

        return response()->noContent();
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
