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
        return $this->request('GET', "/repos/{$owner}/{$repo}/issues", query: [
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
        return $this->request('GET', '/user/repos', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listOrganizations(int $page = 1, int $limit = 50): ?array
    {
        return $this->request('GET', '/user/orgs', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listOrganizationRepos(string $organization, int $page = 1, int $limit = 50): ?array
    {
        return $this->request('GET', '/orgs/'.rawurlencode($organization).'/repos', query: [
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listBranches(string $owner, string $repo): ?array
    {
        return $this->request('GET', "/repos/{$owner}/{$repo}/branches");
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listCommits(string $owner, string $repo, string $branch = 'main', int $limit = 10, int $page = 1): ?array
    {
        return $this->request('GET', "/repos/{$owner}/{$repo}/commits", query: [
            'sha' => $branch,
            'limit' => $limit,
            'page' => $page,
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    public function listPullRequests(string $owner, string $repo, string $state = 'open'): ?array
    {
        return $this->request('GET', "/repos/{$owner}/{$repo}/pulls", query: ['state' => $state]);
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
        return $this->request('GET', "/repos/{$owner}/{$repo}/hooks");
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
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>|null
     */
    private function request(string $method, string $path, array $payload = [], array $query = []): ?array
    {
        $pending = Http::withToken($this->token)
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
