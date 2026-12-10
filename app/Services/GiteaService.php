<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardList;
use App\Models\Card;
use App\Models\Doc;
use App\Models\GiteaLink;
use App\Models\GiteaPushEvent;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Gitea\GiteaClient;
use App\Support\PatCipher;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Throwable;

class GiteaService
{
    public function __construct(private readonly PermissionService $permissions) {}

    public function clientForUser(User $user): GiteaClient
    {
        if (blank($user->gitea_pat)) {
            throw new ApiException(401, 'Gitea account not connected');
        }

        return new GiteaClient((string) PatCipher::decrypt($user->gitea_pat));
    }

    /**
     * Pastikan repo sudah punya webhook ke endpoint /api/gitea/webhook.
     * Non-fatal: kalau PAT tidak punya izin admin, cukup dicatat sebagai error.
     *
     * @return array{registered: bool, alreadyExisted: bool, url: string, error?: string}
     */
    public function ensureWebhookRegistered(GiteaClient $client, string $owner, string $repo): array
    {
        $webhookUrl = rtrim((string) config('taskmanager.backend_url'), '/').'/api/gitea/webhook';

        try {
            $hooks = $client->listWebhooks($owner, $repo);

            $alreadyExists = is_array($hooks) && collect($hooks)->contains(
                fn ($hook): bool => ($hook['config']['url'] ?? null) === $webhookUrl,
            );

            if ($alreadyExists) {
                return ['registered' => false, 'alreadyExisted' => true, 'url' => $webhookUrl];
            }

            $client->createWebhook($owner, $repo, [
                'url' => $webhookUrl,
                'secret' => config('taskmanager.gitea.webhook_secret'),
            ]);

            return ['registered' => true, 'alreadyExisted' => false, 'url' => $webhookUrl];
        } catch (Throwable $exception) {
            Log::warning("Gagal auto-register webhook untuk {$owner}/{$repo}: {$exception->getMessage()}");

            return [
                'registered' => false,
                'alreadyExisted' => false,
                'url' => $webhookUrl,
                'error' => $exception->getMessage(),
            ];
        }
    }

    /**
     * @return array<int, array{fullName: string, owner: string|null, name: string, private: bool, description: string|null}>
     */
    public function listUserRepos(User $user): array
    {
        $client = $this->clientForUser($user);
        $repos = $client->listRepos(limit: 50) ?? [];

        return array_map(fn (array $repo): array => [
            'fullName' => $repo['full_name'],
            'owner' => $repo['owner']['login'] ?? null,
            'name' => $repo['name'],
            'private' => (bool) ($repo['private'] ?? false),
            'description' => $repo['description'] ?? null,
        ], $repos);
    }

    /**
     * PR ikut terbawa endpoint issues Gitea, jadi difilter keluar.
     *
     * @return array<int, array{number: int, title: string, state: string}>
     */
    public function listRepoIssues(User $user, string $owner, string $repo, string $state = 'open'): array
    {
        $client = $this->clientForUser($user);
        $issues = $client->listIssues($owner, $repo, $state, limit: 50) ?? [];

        return collect($issues)
            ->reject(fn (array $issue): bool => isset($issue['pull_request']))
            ->map(fn (array $issue): array => [
                'number' => (int) $issue['number'],
                'title' => $issue['title'],
                'state' => $issue['state'],
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array{owner: string, repo: string, issueId?: int|null, title?: string|null, body?: string|null}  $data
     * @return array{link: GiteaLink, webhook: array<string, mixed>}
     */
    public function linkCardToIssue(User $user, string $cardId, array $data): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $owner = $data['owner'];
        $repo = $data['repo'];
        $client = $this->clientForUser($user);

        if (! empty($data['issueId'])) {
            $issue = $client->getIssue($owner, $repo, (int) $data['issueId']);
        } elseif (! empty($data['title'])) {
            $issue = $client->createIssue($owner, $repo, [
                'title' => $data['title'],
                'body' => $data['body'] ?? '',
            ]);
        } else {
            throw new ApiException(400, 'Either issueId or title is required');
        }

        if ($issue === null) {
            throw new ApiException(400, 'Gagal mengambil issue dari Gitea');
        }

        $link = GiteaLink::create([
            'card_id' => $cardId,
            'gitea_issue_id' => (int) $issue['number'],
            'gitea_repo_owner' => $owner,
            'gitea_repo_name' => $repo,
            'gitea_issue_title' => $issue['title'] ?? null,
            'gitea_issue_state' => $issue['state'] ?? null,
            'last_synced_at' => now(),
        ]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'gitea_linked',
            'metadata' => [
                'issueId' => (int) $issue['number'],
                'repo' => "{$owner}/{$repo}",
            ],
        ]);

        $webhook = $this->ensureWebhookRegistered($client, $owner, $repo);

        return ['link' => $link, 'webhook' => $webhook];
    }

    /**
     * Refresh state semua link Gitea milik sebuah card.
     *
     * @return array<int, array{link: GiteaLink, syncError: string|null}>
     */
    public function syncCardGitea(User $user, string $cardId): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $client = $this->clientForUser($user);
        $links = GiteaLink::query()->where('card_id', $cardId)->get();
        $results = [];

        foreach ($links as $link) {
            try {
                $issue = $client->getIssue(
                    $link->gitea_repo_owner,
                    $link->gitea_repo_name,
                    $link->gitea_issue_id,
                );

                $link->update([
                    'gitea_issue_title' => $issue['title'] ?? null,
                    'gitea_issue_state' => $issue['state'] ?? null,
                    'last_synced_at' => now(),
                ]);

                $results[] = ['link' => $link->refresh(), 'syncError' => null];
            } catch (Throwable $exception) {
                $results[] = ['link' => $link, 'syncError' => $exception->getMessage()];
            }
        }

        return $results;
    }

    public function unlinkCard(User $user, string $cardId, string $linkId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $link = GiteaLink::query()
            ->where('id', $linkId)
            ->where('card_id', $cardId)
            ->first();

        if ($link === null) {
            throw new ApiException(404, 'Resource not found');
        }

        $link->delete();
    }

    /**
     * Konteks tambahan untuk link Gitea: branches, commit terbaru, PR.
     *
     * @return array<int, array{link: GiteaLink, branches: mixed, commits: mixed, pullRequests: mixed}>
     */
    public function getCardGiteaDetails(User $user, string $cardId): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $client = $this->clientForUser($user);
        $links = GiteaLink::query()->where('card_id', $cardId)->get();
        $enriched = [];

        foreach ($links as $link) {
            $branches = [];
            $commits = [];
            $pullRequests = [];

            try {
                $branches = $client->listBranches($link->gitea_repo_owner, $link->gitea_repo_name) ?? [];
            } catch (Throwable) {
                // abaikan — data opsional
            }

            try {
                $commits = $client->listCommits($link->gitea_repo_owner, $link->gitea_repo_name) ?? [];
            } catch (Throwable) {
                // abaikan — data opsional
            }

            try {
                $pullRequests = $client->listPullRequests($link->gitea_repo_owner, $link->gitea_repo_name) ?? [];
            } catch (Throwable) {
                // abaikan — data opsional
            }

            $enriched[] = [
                'link' => $link,
                'branches' => $branches,
                'commits' => $commits,
                'pullRequests' => $pullRequests,
            ];
        }

        return $enriched;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{processed: int, cardIds: array<int, string>}
     */
    public function handleWebhook(array $payload, ?string $signature, string $rawBody): array
    {
        $this->verifySignature($payload, $signature, $rawBody);

        $results = [];

        // Event issue / pull request
        $issue = $payload['issue'] ?? $payload['pull_issue'] ?? null;

        if ($issue !== null) {
            $repo = $payload['repository'] ?? null;

            if ($repo !== null) {
                $links = GiteaLink::query()
                    ->where('gitea_issue_id', $issue['number'])
                    ->where('gitea_repo_owner', $repo['owner']['login'] ?? $repo['owner']['name'])
                    ->where('gitea_repo_name', $repo['name'])
                    ->get();

                foreach ($links as $link) {
                    $link->update([
                        'gitea_issue_state' => $issue['state'] ?? null,
                        'gitea_issue_title' => $issue['title'] ?? null,
                        'last_synced_at' => now(),
                    ]);

                    ActivityLog::create([
                        'card_id' => $link->card_id,
                        'user_id' => null,
                        'action' => 'gitea_'.($payload['action'] ?? 'update'),
                        'metadata' => [
                            'issueNumber' => $issue['number'],
                            'issueState' => $issue['state'] ?? null,
                            'sender' => $payload['sender']['login'] ?? null,
                        ],
                    ]);

                    $results[] = $link->card_id;
                }
            }
        }

        // Event push — simpan histori push dan log ke card yang repo-nya sudah linked.
        if (isset($payload['commits'], $payload['repository'])) {
            $repo = $payload['repository'];
            $repoOwner = $repo['owner']['login'] ?? $repo['owner']['name'];
            $repoName = $repo['name'];
            $commits = $this->mapCommits($payload['commits'], includeUrl: true);

            GiteaPushEvent::create([
                'repo_owner' => $repoOwner,
                'repo_name' => $repoName,
                'branch' => str_replace('refs/heads/', '', (string) ($payload['ref'] ?? '')) ?: 'unknown',
                'pusher_name' => $payload['pusher']['login'] ?? $payload['sender']['login'] ?? null,
                'commits' => $commits,
            ]);

            $pusher = $payload['pusher']['login'] ?? $payload['sender']['login'] ?? null;

            try {
                app(NotificationService::class)->createForPush(
                    $repoOwner,
                    $repoName,
                    str_replace('refs/heads/', '', (string) ($payload['ref'] ?? '')) ?: 'unknown',
                    $pusher,
                    $commits,
                );
            } catch (Throwable $exception) {
                Log::warning("Gagal membuat notifikasi push: {$exception->getMessage()}");
            }

            $links = GiteaLink::query()
                ->where('gitea_repo_owner', $repoOwner)
                ->where('gitea_repo_name', $repoName)
                ->get();

            foreach ($links as $link) {
                ActivityLog::create([
                    'card_id' => $link->card_id,
                    'user_id' => null,
                    'action' => 'gitea_push',
                    'metadata' => [
                        'ref' => $payload['ref'] ?? null,
                        'commits' => $this->mapCommits($payload['commits']),
                    ],
                ]);

                $results[] = $link->card_id;
            }
        }

        return ['processed' => count($results), 'cardIds' => $results];
    }

    /**
     * Histori push untuk repo yang ditautkan ke card mana pun di board.
     *
     * @return Collection<int, GiteaPushEvent>
     */
    public function listPushEventsForBoard(User $user, string $boardId): Collection
    {
        $board = Card::query()->getConnection()->table('boards')
            ->where('id', $boardId)
            ->first(['workspace_id']);

        if ($board === null) {
            throw new ApiException(404, 'Board not found');
        }

        $this->permissions->requireMembership($user, $board->workspace_id);

        $repos = GiteaLink::query()
            ->whereHas('card.list', fn ($query) => $query->where('board_id', $boardId))
            ->get(['gitea_repo_owner', 'gitea_repo_name'])
            ->map(fn (GiteaLink $link): string => $link->gitea_repo_owner."\0".$link->gitea_repo_name)
            ->unique()
            ->map(fn (string $key): array => [
                'owner' => explode("\0", $key)[0],
                'name' => explode("\0", $key)[1],
            ]);

        if ($repos->isEmpty()) {
            return collect();
        }

        return GiteaPushEvent::query()
            ->where(function ($query) use ($repos): void {
                foreach ($repos as $repo) {
                    $query->orWhere(fn ($pair) => $pair
                        ->where('repo_owner', $repo['owner'])
                        ->where('repo_name', $repo['name']));
                }
            })
            ->orderByDesc('created_at')
            ->limit(30)
            ->get();
    }

    /**
     * @return array{owner: string, repo: string, issues: array<int, array<string, mixed>>}
     */
    public function listIssuesForCard(User $user, string $cardId, string $state = 'open'): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        ['owner' => $owner, 'repo' => $repo] = $this->workspaceRepo($workspaceId);

        return [
            'owner' => $owner,
            'repo' => $repo,
            'issues' => $this->listRepoIssues($user, $owner, $repo, $state),
        ];
    }

    /**
     * @return array{owner: string, repo: string, branch: string|null, page: int, limit: int, hasMore: bool, commits: array<int, array<string, mixed>>}
     */
    public function listBoardCommits(User $user, string $boardId, ?string $branch, int $page, int $limit): array
    {
        ['owner' => $owner, 'repo' => $repo] = $this->boardRepo($user, $boardId);

        $safeLimit = min(max($limit ?: 20, 1), 50);
        $safePage = max($page ?: 1, 1);
        $client = $this->clientForUser($user);

        $commits = $client->listCommits($owner, $repo, $branch ?: 'main', $safeLimit, $safePage) ?? [];

        return [
            'owner' => $owner,
            'repo' => $repo,
            'branch' => $branch,
            'page' => $safePage,
            'limit' => $safeLimit,
            'hasMore' => count($commits) === $safeLimit,
            'commits' => array_map(function (array $commit) use ($branch): array {
                $sha = (string) ($commit['sha'] ?? $commit['id'] ?? '');
                $message = (string) ($commit['commit']['message'] ?? $commit['message'] ?? '');

                return [
                    'sha' => $sha,
                    'shortSha' => substr($sha, 0, 7),
                    'message' => trim(preg_split('/\r?\n/', $message)[0] ?? ''),
                    'author' => $commit['commit']['author']['name']
                        ?? $commit['author']['login']
                        ?? $commit['author']['name']
                        ?? null,
                    'date' => $commit['commit']['author']['date'] ?? $commit['created'] ?? null,
                    'url' => $commit['html_url'] ?? $commit['url'] ?? null,
                    'branch' => $branch,
                ];
            }, $commits),
        ];
    }

    /**
     * @return array{owner: string, repo: string, branches: array<int, string>}
     */
    public function listBoardBranches(User $user, string $boardId): array
    {
        ['owner' => $owner, 'repo' => $repo] = $this->boardRepo($user, $boardId);

        $branches = $this->clientForUser($user)->listBranches($owner, $repo) ?? [];

        return [
            'owner' => $owner,
            'repo' => $repo,
            'branches' => array_values(array_filter(array_map(
                fn (array $item): ?string => $item['name'] ?? null,
                $branches,
            ))),
        ];
    }

    /**
     * @return array{owner: string, repo: string, issues: array<int, array<string, mixed>>}
     */
    public function listImportableIssues(User $user, string $boardId): array
    {
        ['owner' => $owner, 'repo' => $repo] = $this->boardRepo($user, $boardId);

        $issues = $this->clientForUser($user)->listIssues($owner, $repo, 'open', 1, 50) ?? [];

        $linked = GiteaLink::query()
            ->whereHas('card.list', fn ($query) => $query->where('board_id', $boardId))
            ->where('gitea_repo_owner', $owner)
            ->where('gitea_repo_name', $repo)
            ->pluck('gitea_issue_id')
            ->all();

        $importable = collect($issues)
            ->reject(fn (array $issue): bool => isset($issue['pull_request']))
            ->reject(fn (array $issue): bool => in_array((int) $issue['number'], $linked, true))
            ->map(fn (array $issue): array => [
                'number' => (int) $issue['number'],
                'title' => $issue['title'],
                'state' => $issue['state'],
            ])
            ->values()
            ->all();

        return ['owner' => $owner, 'repo' => $repo, 'issues' => $importable];
    }

    /**
     * @param  array<int, int>  $issueNumbers
     * @return array<int, Card>
     */
    public function importIssuesAsCards(User $user, string $boardId, string $listId, array $issueNumbers): array
    {
        ['owner' => $owner, 'repo' => $repo] = $this->boardRepo($user, $boardId);

        $list = BoardList::query()->where('id', $listId)->where('board_id', $boardId)->first();
        if ($list === null) {
            throw new ApiException(400, 'List tidak valid untuk board ini');
        }
        if ($issueNumbers === []) {
            throw new ApiException(400, 'Pilih minimal satu issue untuk di-import');
        }

        $client = $this->clientForUser($user);
        $position = (Card::query()->where('list_id', $listId)->max('position') ?? -1) + 1;
        $cards = [];

        foreach ($issueNumbers as $issueNumber) {
            $issue = $client->getIssue($owner, $repo, (int) $issueNumber);
            if ($issue === null) {
                continue;
            }

            $card = Card::create([
                'title' => $issue['title'],
                'description' => $issue['body'] ?? null,
                'list_id' => $listId,
                'position' => $position++,
            ]);

            GiteaLink::create([
                'card_id' => $card->id,
                'gitea_issue_id' => (int) $issue['number'],
                'gitea_repo_owner' => $owner,
                'gitea_repo_name' => $repo,
                'gitea_issue_title' => $issue['title'] ?? null,
                'gitea_issue_state' => $issue['state'] ?? null,
                'last_synced_at' => now(),
            ]);

            ActivityLog::create([
                'card_id' => $card->id,
                'user_id' => $user->id,
                'action' => 'gitea_linked',
                'metadata' => [
                    'issueId' => (int) $issue['number'],
                    'repo' => "{$owner}/{$repo}",
                    'imported' => true,
                ],
            ]);

            $cards[] = $card;
        }

        return $cards;
    }

    /**
     * @return array{owner: string, repo: string}
     */
    private function boardRepo(User $user, string $boardId): array
    {
        $board = Board::find($boardId);
        if ($board === null) {
            throw new ApiException(404, 'Board not found');
        }

        $this->permissions->requireMembership($user, $board->workspace_id);

        return $this->workspaceRepo($board->workspace_id);
    }

    /**
     * @return array{owner: string, repo: string}
     */
    private function workspaceRepo(string $workspaceId): array
    {
        $workspace = Workspace::find($workspaceId);

        if ($workspace === null || blank($workspace->gitea_repo_owner) || blank($workspace->gitea_repo_name)) {
            throw new ApiException(400, 'Workspace ini belum terhubung ke repo Gitea manapun.');
        }

        return ['owner' => $workspace->gitea_repo_owner, 'repo' => $workspace->gitea_repo_name];
    }

    /**
     * Push dokumen wiki ke repo Gitea workspace.
     *
     * @return array<string, mixed>|null
     */
    public function pushDocToGiteaWiki(Doc $doc, User $user): ?array
    {
        $this->permissions->requireMembership($user, $doc->workspace_id);

        $workspace = Workspace::find($doc->workspace_id);

        if ($workspace === null || blank($workspace->gitea_repo_owner) || blank($workspace->gitea_repo_name)) {
            throw new ApiException(400, 'Workspace belum terhubung ke repo Gitea');
        }

        $client = $this->clientForUser($user);

        return $client->createWikiPage($workspace->gitea_repo_owner, $workspace->gitea_repo_name, [
            'title' => $doc->title,
            'content_base64' => base64_encode($doc->content),
            'message' => "Sync dari AGSATU Task Manager: {$doc->title}",
        ]);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function verifySignature(array $payload, ?string $signature, string $rawBody): void
    {
        $secret = (string) config('taskmanager.gitea.webhook_secret');

        if ($secret === '' || $signature === null) {
            return;
        }

        // HMAC dihitung dari body mentah yang dikirim Gitea, bukan JSON ulang.
        $body = $rawBody !== '' ? $rawBody : json_encode($payload);
        $expected = hash_hmac('sha256', $body, $secret);

        if (! hash_equals($expected, $signature) && ! hash_equals('sha256='.$expected, $signature)) {
            throw new ApiException(401, 'Invalid webhook signature');
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $commits
     * @return array<int, array{message: string, author: string|null, id: string, url?: string}>
     */
    private function mapCommits(array $commits, bool $includeUrl = false): array
    {
        return array_map(function (array $commit) use ($includeUrl): array {
            $mapped = [
                'message' => $commit['message'] ?? '',
                'author' => $commit['author']['name'] ?? null,
                'id' => substr((string) ($commit['id'] ?? ''), 0, 7),
            ];

            if ($includeUrl) {
                $mapped['url'] = $commit['url'] ?? null;
            }

            return $mapped;
        }, $commits);
    }
}
