<?php

namespace App\Services\Gitea;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Client REST API Gitea. Semua request memakai bearer token milik user.
 */
class GiteaClient
{
    private readonly string $baseUrl;

    public function __construct(private readonly string $token)
    {
        $this->baseUrl = rtrim((string) config('taskmanager.gitea.base_url'), '/');
    }

    /**
     * @return array<string, mixed>|null
     */
    public function testConnection(): ?array
    {
        return $this->request('GET', '/user');
    }

    /**
     * Profil publik pengguna Gitea.
     *
     * @return array<string, mixed>|null
     */
    public function getUser(string $username): ?array
    {
        return $this->request('GET', '/users/'.rawurlencode($username));
    }

    /**
     * Update profil akun Gitea milik token yang dipakai.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>|null
     */
    public function updateUserSettings(array $data): ?array
    {
        return $this->request('PATCH', '/user/settings', $data);
    }

    /**
     * Update data pengguna lewat API admin Gitea (mis. email).
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>|null
     */
    public function adminUpdateUser(string $username, array $data): ?array
    {
        return $this->request('PATCH', '/admin/users/'.rawurlencode($username), $data);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getRepo(string $owner, string $repo): ?array
    {
        return $this->request('GET', "/repos/{$owner}/{$repo}");
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getIssue(string $owner, string $repo, int $index): ?array
    {
        return $this->request('GET', "/repos/{$owner}/{$repo}/issues/{$index}");
    }

    /**
     * @param  array{title: string, body?: string}  $data
     * @return array<string, mixed>|null
     */
    public function createIssue(string $owner, string $repo, array $data): ?array
    {
        return $this->request('POST', "/repos/{$owner}/{$repo}/issues", $data);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listIssues(string $owner, string $repo, string $state = 'open', int $page = 1, int $limit = 30): ?array
    {
        return $this->listRequest('GET', "/repos/{$owner}/{$repo}/issues", query: [
            'state' => $state,
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * Repo yang bisa diakses PAT user ini (milik sendiri + share/org).
     *
     * @return array<int, array<string, mixed>>|null
     */
    public function listRepos(int $page = 1, int $limit = 50): ?array
    {
        return $this->listRequest('GET', '/user/repos', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listOrganizations(int $page = 1, int $limit = 50): ?array
    {
        return $this->listRequest('GET', '/user/orgs', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listOrganizationRepos(string $organization, int $page = 1, int $limit = 50): ?array
    {
        return $this->listRequest('GET', '/orgs/'.rawurlencode($organization).'/repos', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listBranches(string $owner, string $repo): ?array
    {
        return $this->listRequest('GET', "/repos/{$owner}/{$repo}/branches");
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listCommits(string $owner, string $repo, ?string $branch = null, int $limit = 10, int $page = 1): ?array
    {
        return $this->listRequest('GET', "/repos/{$owner}/{$repo}/commits", query: [
            'sha' => $branch ?? $this->defaultBranch($owner, $repo),
            'limit' => $limit,
            'page' => $page,
        ]);
    }

    /**
     * Branch default repo di Gitea (bisa main/master/ lainnya).
     */
    public function defaultBranch(string $owner, string $repo): string
    {
        $repository = $this->getRepo($owner, $repo);
        $branch = $repository['default_branch'] ?? null;

        return is_string($branch) && $branch !== '' ? $branch : 'main';
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listPullRequests(string $owner, string $repo, string $state = 'open'): ?array
    {
        return $this->listRequest('GET', "/repos/{$owner}/{$repo}/pulls", query: ['state' => $state]);
    }

    /**
     * Pull request tertentu; null bila issue bukan PR (404).
     *
     * @return array<string, mixed>|null
     */
    public function getPullRequest(string $owner, string $repo, int $index): ?array
    {
        try {
            return $this->request('GET', "/repos/{$owner}/{$repo}/pulls/{$index}");
        } catch (RuntimeException) {
            return null;
        }
    }

    /**
     * Status commit/CI untuk satu ref (mis. head SHA PR).
     *
     * @return array<int, array<string, mixed>>|null
     */
    public function listCommitStatuses(string $owner, string $repo, string $ref): ?array
    {
        try {
            return $this->listRequest('GET', "/repos/{$owner}/{$repo}/commits/{$ref}/statuses");
        } catch (RuntimeException) {
            return null;
        }
    }

    /**
     * Review sebuah pull request (APPROVED / REQUEST_CHANGES / COMMENT / PENDING).
     *
     * @return array<int, array<string, mixed>>|null
     */
    public function listPullRequestReviews(string $owner, string $repo, int $index): ?array
    {
        try {
            return $this->listRequest('GET', "/repos/{$owner}/{$repo}/pulls/{$index}/reviews");
        } catch (RuntimeException) {
            return null;
        }
    }

    /**
     * @param  array{title: string, content_base64: string, message?: string}  $data
     * @return array<string, mixed>|null
     */
    public function createWikiPage(string $owner, string $repo, array $data): ?array
    {
        return $this->request('POST', "/repos/{$owner}/{$repo}/wiki/new", $data);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listWebhooks(string $owner, string $repo): ?array
    {
        return $this->listRequest('GET', "/repos/{$owner}/{$repo}/hooks");
    }

    /**
     * @param  array{url: string, secret?: string|null, events?: array<int, string>}  $data
     * @return array<string, mixed>|null
     */
    public function createWebhook(string $owner, string $repo, array $data): ?array
    {
        return $this->request('POST', "/repos/{$owner}/{$repo}/hooks", [
            'type' => 'gitea',
            'config' => [
                'url' => $data['url'],
                'content_type' => 'json',
                'secret' => $data['secret'] ?? '',
            ],
            'events' => $data['events'] ?? ['issues', 'issue_comment', 'pull_request', 'push'],
            'active' => true,
        ]);
    }

    /**
     * Endpoint daftar Gitea mengembalikan array JSON (list of object).
     * Normalisasi agar bernilai list berisi map string=>mixed.
     *
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>|null
     */
    private function listRequest(string $method, string $path, array $payload = [], array $query = []): ?array
    {
        $result = $this->request($method, $path, $payload, $query);

        if ($result === null) {
            return null;
        }

        $items = [];

        foreach ($result as $item) {
            if (is_array($item)) {
                /** @var array<string, mixed> $item */
                $items[] = $item;
            }
        }

        return $items;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>|null
     */
    private function request(string $method, string $path, array $payload = [], array $query = []): ?array
    {
        $pending = Http::withToken($this->token)
            ->connectTimeout((int) config('taskmanager.gitea.connect_timeout_seconds', 2))
            ->timeout((int) config('taskmanager.gitea.timeout_seconds', 5))
            ->acceptJson()
            ->withHeaders(['Content-Type' => 'application/json']);

        if ($query !== []) {
            $pending = $pending->withQueryParameters($query);
        }

        /** @var Response $response */
        $response = $pending->send($method, $this->baseUrl.'/api/v1'.$path, $payload === [] ? [] : ['json' => $payload]);

        if ($response->failed()) {
            throw new RuntimeException(sprintf(
                'Gitea API %d: %s',
                $response->status(),
                Str::limit($response->body(), 200, ''),
            ));
        }

        if ($response->status() === 204) {
            return null;
        }

        return $response->json();
    }
}
