<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Gitea\LinkGiteaIssueRequest;
use App\Http\Resources\CardResource;
use App\Http\Resources\GiteaLinkResource;
use App\Http\Resources\GiteaPushEventResource;
use App\Models\GiteaSetting;
use App\Services\GiteaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class GiteaController extends Controller
{
    public function __construct(private readonly GiteaService $gitea) {}

    public function link(LinkGiteaIssueRequest $request, string $cardId): JsonResponse
    {
        $result = $this->gitea->linkCardToIssue(
            $request->user(),
            $cardId,
            $request->validated(),
        );

        return response()->json([
            'link' => new GiteaLinkResource($result['link']),
            'webhook' => $result['webhook'],
        ], 201);
    }

    public function sync(Request $request, string $cardId): JsonResponse
    {
        $results = $this->gitea->syncCardGitea($request->user(), $cardId);

        $links = array_map(function (array $item): array {
            $resolved = (new GiteaLinkResource($item['link']))->resolve();

            return $item['syncError'] === null
                ? $resolved
                : [...$resolved, 'syncError' => $item['syncError']];
        }, $results);

        return response()->json(['links' => $links]);
    }

    public function unlink(Request $request, string $cardId, string $linkId): Response
    {
        $this->gitea->unlinkCard($request->user(), $cardId, $linkId);

        return response()->noContent();
    }

    public function details(Request $request, string $cardId): JsonResponse
    {
        $details = array_map(fn (array $item): array => [
            'link' => (new GiteaLinkResource($item['link']))->resolve(),
            'branches' => $item['branches'],
            'commits' => $item['commits'],
            'pullRequests' => $item['pullRequests'],
        ], $this->gitea->getCardGiteaDetails($request->user(), $cardId));

        return response()->json(['details' => $details]);
    }

    public function webhook(Request $request): JsonResponse
    {
        $signature = $request->header('X-Gitea-Signature')
            ?? $request->header('X-Hub-Signature-256');

        $result = $this->gitea->handleWebhook(
            $request->all(),
            $signature,
            $request->getContent(),
        );

        return response()->json($result);
    }

    public function repos(Request $request): JsonResponse
    {
        $setting = GiteaSetting::query()->find(1);
        $organizations = $setting?->configuredOrganizations() ?? [];
        $connected = $this->gitea->hasSharedAccount();
        $data = $request->validate([
            'workspaceId' => ['required_without:cardId', 'string'],
            'cardId' => ['required_without:workspaceId', 'string', 'regex:/^c[a-z0-9]{24}$/'],
        ]);
        $repos = [];

        if ($connected && $organizations !== []) {
            if (isset($data['workspaceId'])) {
                $repos = $this->gitea->listRepositoriesForWorkspace(
                    $request->user(),
                    $data['workspaceId'],
                    $organizations,
                );
            } else {
                $repos = $this->gitea->listRepositoriesForCard(
                    $request->user(),
                    $data['cardId'],
                    $organizations,
                );
            }
        }

        return response()->json([
            'connected' => $connected,
            'organization' => $organizations[0] ?? null,
            'organizations' => $organizations,
            'repos' => $repos,
        ]);
    }

    public function issues(Request $request, string $owner, string $repo): JsonResponse
    {
        $data = $request->validate([
            'cardId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
        ]);

        return response()->json([
            'issues' => $this->gitea->listRepoIssues(
                $request->user(),
                $owner,
                $repo,
                (string) $request->query('state', 'open'),
                $data['cardId'],
            ),
        ]);
    }

    public function cardIssues(Request $request, string $cardId): JsonResponse
    {
        return response()->json($this->gitea->listIssuesForCard(
            $request->user(),
            $cardId,
            (string) ($request->query('state') ?: 'open'),
        ));
    }

    public function boardCommits(Request $request, string $boardId): JsonResponse
    {
        return response()->json($this->gitea->listBoardCommits(
            $request->user(),
            $boardId,
            $request->query('branch') ? (string) $request->query('branch') : null,
            (int) ($request->query('page') ?: 1),
            (int) ($request->query('limit') ?: 20),
        ));
    }

    public function boardBranches(Request $request, string $boardId): JsonResponse
    {
        return response()->json($this->gitea->listBoardBranches($request->user(), $boardId));
    }

    public function importableIssues(Request $request, string $boardId): JsonResponse
    {
        return response()->json($this->gitea->listImportableIssues($request->user(), $boardId));
    }

    public function import(Request $request, string $boardId): JsonResponse
    {
        $data = $request->validate([
            'statusId' => ['required', 'string', 'regex:/^c[a-z0-9]{24}$/'],
            'issueNumbers' => ['required', 'array', 'min:1'],
            'issueNumbers.*' => ['integer'],
        ]);

        $cards = $this->gitea->importIssuesAsCards(
            $request->user(),
            $boardId,
            $data['statusId'],
            $data['issueNumbers'],
        );

        return response()->json(['cards' => CardResource::collection($cards)], 201);
    }

    public function pushEvents(Request $request, string $boardId): JsonResponse
    {
        return response()->json([
            'events' => GiteaPushEventResource::collection(
                $this->gitea->listPushEventsForBoard($request->user(), $boardId),
            ),
        ]);
    }
}
