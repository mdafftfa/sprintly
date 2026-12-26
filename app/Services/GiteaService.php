<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Doc;
use App\Models\GiteaLink;
use App\Models\GiteaPushEvent;
use App\Models\GiteaSetting;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Gitea\GiteaClient;
use App\Support\PatCipher;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class GiteaService
{
    private const GITEA_PAGE_SIZE = 50;

    public function __construct(private readonly PermissionService $permissions) {}

    public function clientForUser(User $user): GiteaClient
    {
        $sharedSetting = GiteaSetting::query()->find(1);
        $sharedToken = $this->sharedAccountToken($sharedSetting);

        if ($sharedToken !== null) {
            return new GiteaClient($sharedToken);
        }

        if (
            $sharedSetting?->organization !== null
            || $sharedSetting?->gitea_oauth_id !== null
            || $sharedSetting?->gitea_username !== null
        ) {
            throw new ApiException(401, 'Koneksi Gitea Superadmin tidak tersedia. Periksa pengaturan Gitea.');
        }

        if (filled($user->gitea_pat)) {
            return new GiteaClient((string) PatCipher::decrypt($user->gitea_pat));
        }

        $oauthToken = $user->gitea_oauth_access_token;

        if (
            filled($oauthToken)
            && ($user->gitea_oauth_expires_at === null || $user->gitea_oauth_expires_at->isFuture())
        ) {
            return new GiteaClient($oauthToken);
        }

        throw new ApiException(401, 'Gitea account not connected');
    }

    public function hasSharedAccount(): bool
    {
        return $this->sharedAccountToken() !== null;
    }

    /**
     * Ambil profil Gitea terkini untuk username tertentu.
     *
     * @return array{bio: ?string, location: ?string, website: ?string, followers: int, following: int, joinedAt: ?string, htmlUrl: ?string, email: ?string, name: ?string, avatarUrl: ?string}|null
     */
    public function fetchGiteaUserProfile(string $username, ?User $viewer = null, bool $fresh = false): ?array
    {
        if (blank($username)) {
            return null;
        }

        $cacheKey = 'gitea:user-profile:'.mb_strtolower($username);

        if (! $fresh) {
            $cached = Cache::get($cacheKey);

            if (is_array($cached) && array_key_exists('profile', $cached)) {
                return $cached['profile'];
            }
        }

        try {
            $client = $viewer !== null ? $this->clientForUser($viewer) : $this->sharedClient();
            $data = $client->getUser($username);
        } catch (Throwable $exception) {
            Log::warning("Gagal mengambil profil Gitea @{$username}: {$exception->getMessage()}");
            Cache::put(
                $cacheKey,
                ['profile' => null],
                now()->addSeconds((int) config('taskmanager.gitea.failure_cache_seconds', 30)),
            );

            return null;
        }

        if (! is_array($data)) {
            Cache::put(
                $cacheKey,
                ['profile' => null],
                now()->addSeconds((int) config('taskmanager.gitea.failure_cache_seconds', 30)),
            );

            return null;
        }

        $profile = $this->mapGiteaUserProfile($data);

        Cache::put(
            $cacheKey,
            ['profile' => $profile],
            now()->addSeconds((int) config('taskmanager.gitea.profile_cache_seconds', 120)),
        );

        return $profile;
    }

    /**
     * Ambil data repo Gitea dengan cache singkat agar profil workspace tidak
     * memanggil API Gitea berulang kali untuk repo yang sama.
     *
     * @return array<string, mixed>|null
     */
    public function getRepoSummary(string $owner, string $repo, ?User $viewer = null, bool $fresh = false): ?array
    {
        $cacheKey = 'gitea:repo:'.mb_strtolower($owner).'/'.mb_strtolower($repo);

        if (! $fresh) {
            $cached = Cache::get($cacheKey);

            if (is_array($cached) && array_key_exists('repo', $cached)) {
                return $cached['repo'];
            }
        }

        try {
            $client = $viewer !== null ? $this->clientForUser($viewer) : $this->sharedClient();
            $data = $client->getRepo($owner, $repo);
        } catch (Throwable $exception) {
            Log::warning("Gagal mengambil repo Gitea {$owner}/{$repo}: {$exception->getMessage()}");
            Cache::put(
                $cacheKey,
                ['repo' => null],
                now()->addSeconds((int) config('taskmanager.gitea.failure_cache_seconds', 30)),
            );

            return null;
        }

        if (! is_array($data)) {
            Cache::put(
                $cacheKey,
                ['repo' => null],
                now()->addSeconds((int) config('taskmanager.gitea.failure_cache_seconds', 30)),
            );

            return null;
        }

        Cache::put(
            $cacheKey,
            ['repo' => $data],
            now()->addSeconds((int) config('taskmanager.gitea.repo_cache_seconds', 120)),
        );

        return $data;
    }

    /**
     * Simpan salinan profil Gitea ke users agar tetap tampil saat Gitea tidak tersedia.
     *
     * @param  array<string, mixed>  $profile
     */
    public function cacheGiteaProfile(User $user, array $profile): void
    {
        $patch = [
            'bio' => $profile['bio'] ?? null,
            'location' => $profile['location'] ?? null,
            'website' => $profile['website'] ?? null,
            'followers_count' => (int) ($profile['followers'] ?? 0),
            'following_count' => (int) ($profile['following'] ?? 0),
            'gitea_html_url' => $profile['htmlUrl'] ?? null,
            'gitea_profile_synced_at' => now(),
        ];

        if (! empty($profile['joinedAt'])) {
            try {
                $patch['gitea_joined_at'] = Carbon::parse((string) $profile['joinedAt']);
            } catch (Throwable) {
                // abaikan tanggal yang tidak valid
            }
        }

        if (filled($profile['name'] ?? null)) {
            $patch['name'] = (string) $profile['name'];
        }

        if (filled($profile['avatarUrl'] ?? null)) {
            $patch['avatar_url'] = (string) $profile['avatarUrl'];
        }

        // Email lokal adalah identitas login dan hanya diubah lewat form profil,
        // bukan dari profil Gitea (yang bisa berisi alamat noreply).
        $user->forceFill($patch)->save();
    }

    /**
     * Update profil milik Superadmin/Admin. Bila akun tersambung Gitea, perubahan
     * dikirim ke Gitea agar profil Sprintly tetap sama persis.
     *
     * @param  array{name: string, email: string, bio?: ?string, location?: ?string, website?: ?string}  $data
     */
    public function updateOwnProfile(User $user, array $data): User
    {
        $client = $this->ownClientForUser($user);
        $email = mb_strtolower($data['email']);
        $bio = $data['bio'] ?? null;
        $location = $data['location'] ?? null;
        $website = $data['website'] ?? null;

        if ($client === null) {
            if (filled($user->gitea_username)) {
                throw new ApiException(422, 'Akun Gitea terhubung tetapi token tidak tersedia. Hubungkan ulang akun Gitea di Pengaturan.');
            }

            $user->forceFill([
                'name' => $data['name'],
                'email' => $email,
                'bio' => $bio,
                'location' => $location,
                'website' => $website,
            ])->save();

            return $user->refresh();
        }

        $username = (string) $user->gitea_username;

        try {
            $client->updateUserSettings([
                'full_name' => $data['name'],
                'description' => $bio ?? '',
                'location' => $location ?? '',
                'website' => $website ?? '',
            ]);

            if ($email !== mb_strtolower((string) $user->email)) {
                $this->updateGiteaEmail($client, $username, $email);
            }
        } catch (ApiException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw new ApiException(502, 'Gagal menyimpan profil ke Gitea: '.$exception->getMessage());
        }

        $user->forceFill([
            'name' => $data['name'],
            'email' => $email,
            'bio' => $bio,
            'location' => $location,
            'website' => $website,
        ])->save();

        $fresh = $this->fetchGiteaUserProfile($username, $user, true);

        if ($fresh !== null) {
            $this->cacheGiteaProfile($user, $fresh);
        }

        return $user->refresh();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{bio: ?string, location: ?string, website: ?string, followers: int, following: int, joinedAt: ?string, htmlUrl: ?string, email: ?string, name: ?string, avatarUrl: ?string}
     */
    private function mapGiteaUserProfile(array $data): array
    {
        $created = $data['created'] ?? null;
        $joinedAt = null;

        if (is_string($created) && $created !== '') {
            try {
                $joinedAt = Carbon::parse($created)->toJSON();
            } catch (Throwable) {
                $joinedAt = null;
            }
        }

        return [
            'bio' => $this->nullableString($data['description'] ?? null),
            'location' => $this->nullableString($data['location'] ?? null),
            'website' => $this->nullableString($data['website'] ?? null),
            'followers' => (int) ($data['followers_count'] ?? 0),
            'following' => (int) ($data['following_count'] ?? 0),
            'joinedAt' => $joinedAt,
            'htmlUrl' => $this->nullableString($data['html_url'] ?? null),
            'email' => $this->nullableString($data['email'] ?? null),
            'name' => $this->nullableString($data['full_name'] ?? null)
                ?? $this->nullableString($data['login'] ?? null),
            'avatarUrl' => $this->nullableString($data['avatar_url'] ?? null),
        ];
    }

    private function nullableString(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Token milik pengguna sendiri; tidak memakai token bersama kecuali akun
     * tersebut memang pemilik akun Gitea bersama (Superadmin).
     */
    private function ownClientForUser(User $user): ?GiteaClient
    {
        if (filled($user->gitea_pat)) {
            return new GiteaClient((string) PatCipher::decrypt($user->gitea_pat));
        }

        $oauthToken = $user->gitea_oauth_access_token;

        if (
            filled($oauthToken)
            && ($user->gitea_oauth_expires_at === null || $user->gitea_oauth_expires_at->isFuture())
        ) {
            return new GiteaClient($oauthToken);
        }

        $setting = GiteaSetting::query()->find(1);

        if (
            $setting !== null
            && filled($setting->gitea_username)
            && filled($user->gitea_username)
            && strcasecmp((string) $setting->gitea_username, (string) $user->gitea_username) === 0
        ) {
            $token = $this->sharedAccountToken($setting);

            if ($token !== null) {
                return new GiteaClient($token);
            }
        }

        return null;
    }

    private function updateGiteaEmail(GiteaClient $ownClient, string $username, string $email): void
    {
        $clients = [$ownClient];

        try {
            $clients[] = $this->sharedClient();
        } catch (Throwable) {
            // token bersama tidak tersedia
        }

        foreach ($clients as $client) {
            try {
                $client->adminUpdateUser($username, ['email' => $email]);

                return;
            } catch (Throwable) {
                continue;
            }
        }

        throw new ApiException(
            422,
            'Email gagal diubah di Gitea. Pastikan token punya akses admin Gitea atau ubah email langsung di Gitea.',
        );
    }

    /**
     * Client untuk proses latar (sync review/CI) memakai akun Gitea bersama.
     */
    public function reviewClient(): GiteaClient
    {
        return $this->sharedClient();
    }

    public function sharedAccountUsername(): ?string
    {
        return GiteaSetting::query()->find(1)?->gitea_username;
    }

    /**
     * @return array<int, array{login: string, name: string}>
     */
    public function listSharedOrganizations(): array
    {
        return $this->listOrganizations($this->sharedClient());
    }

    /**
     * @return array<int, array{fullName: string, name: string, private: bool, description: string|null, url: string|null, avatarUrl: string|null, defaultBranch: string|null, createdAt: string|null}>
     */
    public function listSharedOrganizationRepos(string $organization): array
    {
        return $this->listOrganizationRepositories($this->sharedClient(), $organization);
    }

    /**
     * Anggota organisasi Gitea (dipakai halaman Organisasi). Null bila akun
     * bersama belum terhubung atau API gagal, agar pemanggil bisa fallback
     * ke anggota workspace yang tersimpan di database.
     *
     * @return array<int, array{login: string, name: string, email: string|null, avatarUrl: string|null, htmlUrl: string|null}>|null
     */
    public function listOrganizationMembers(string $organization): ?array
    {
        $organization = trim($organization);

        if ($organization === '') {
            return null;
        }

        $cacheKey = 'gitea:org-members:'.mb_strtolower($organization);
        $cached = Cache::get($cacheKey);

        if (is_array($cached) && array_key_exists('members', $cached)) {
            return $cached['members'];
        }

        try {
            if (! $this->hasSharedAccount()) {
                return null;
            }

            $client = $this->sharedClient();
            $members = [];

            for ($page = 1; ; $page++) {
                $pageMembers = $client->listOrganizationMembers($organization, $page, self::GITEA_PAGE_SIZE) ?? [];

                foreach ($pageMembers as $member) {
                    $mapped = $this->mapOrganizationMember($member);

                    if ($mapped !== null) {
                        $members[mb_strtolower($mapped['login'])] = $mapped;
                    }
                }

                if (count($pageMembers) < self::GITEA_PAGE_SIZE) {
                    break;
                }
            }

            $members = array_values($members);

            Cache::put(
                $cacheKey,
                ['members' => $members],
                now()->addSeconds((int) config('taskmanager.gitea.repo_cache_seconds', 120)),
            );

            return $members;
        } catch (Throwable $exception) {
            Log::warning("Gagal mengambil anggota organisasi Gitea {$organization}: {$exception->getMessage()}");

            Cache::put(
                $cacheKey,
                ['members' => null],
                now()->addSeconds((int) config('taskmanager.gitea.failure_cache_seconds', 30)),
            );

            return null;
        }
    }

    /**
     * Status keanggotaan pengguna pada organisasi Gitea yang dipilih Superadmin.
     * 'unconfigured' berarti belum ada organisasi yang dipilih sehingga gate
     * tidak aktif. 'unverified' berarti keanggotaan tidak dapat dipastikan
     * (akun bersama belum terhubung atau API Gitea gagal).
     *
     * @return 'unconfigured'|'member'|'not_member'|'unverified'
     */
    public function organizationMembershipStatus(?string $giteaUsername, ?string $email = null): string
    {
        $organizations = GiteaSetting::query()->find(1)?->configuredOrganizations() ?? [];

        if ($organizations === []) {
            return 'unconfigured';
        }

        $login = is_string($giteaUsername) && trim($giteaUsername) !== ''
            ? mb_strtolower(trim($giteaUsername))
            : null;
        $normalizedEmail = is_string($email) && trim($email) !== ''
            ? mb_strtolower(trim($email))
            : null;

        if ($login === null && $normalizedEmail === null) {
            return 'not_member';
        }

        $readable = 0;
        $failed = 0;

        foreach ($organizations as $organization) {
            $members = $this->listOrganizationMembers($organization);

            if ($members === null) {
                $failed++;

                continue;
            }

            $readable++;

            foreach ($members as $member) {
                if ($login !== null && mb_strtolower($member['login']) === $login) {
                    return 'member';
                }

                if ($normalizedEmail !== null
                    && $member['email'] !== null
                    && mb_strtolower($member['email']) === $normalizedEmail) {
                    return 'member';
                }
            }
        }

        if ($readable === 0) {
            return 'unverified';
        }

        return $failed > 0 ? 'unverified' : 'not_member';
    }

    /**
     * Wajibkan pengguna menjadi anggota salah satu organisasi Gitea yang
     * dikonfigurasi Superadmin. Gate tidak aktif bila belum ada organisasi
     * yang dipilih (fase setup).
     */
    public function requireConfiguredOrganizationMembership(?string $giteaUsername, ?string $email = null): void
    {
        $status = $this->organizationMembershipStatus($giteaUsername, $email);

        if ($status === 'unconfigured' || $status === 'member') {
            return;
        }

        if ($status === 'unverified') {
            throw new ApiException(503, 'Tidak dapat memverifikasi keanggotaan organisasi Gitea saat ini. Coba lagi beberapa saat lagi.');
        }

        $organizations = GiteaSetting::query()->find(1)?->configuredOrganizations() ?? [];
        $organizationList = implode(', ', $organizations);
        $account = is_string($giteaUsername) && trim($giteaUsername) !== ''
            ? '@'.trim($giteaUsername)
            : 'Anda';

        throw new ApiException(
            403,
            "Akun Gitea {$account} belum menjadi anggota organisasi Gitea yang dikonfigurasi ({$organizationList}). Minta Superadmin menambahkan akun ke organisasi terlebih dahulu.",
        );
    }

    /**
     * @param  array<string, mixed>  $member
     * @return array{login: string, name: string, email: string|null, avatarUrl: string|null, htmlUrl: string|null}|null
     */
    private function mapOrganizationMember(array $member): ?array
    {
        $login = $member['login'] ?? $member['username'] ?? null;

        if (! is_string($login) || trim($login) === '') {
            return null;
        }

        $login = trim($login);

        return [
            'login' => $login,
            'name' => $this->nullableString($member['full_name'] ?? null) ?? $login,
            'email' => $this->nullableString($member['email'] ?? null),
            'avatarUrl' => $this->nullableString($member['avatar_url'] ?? null),
            'htmlUrl' => $this->nullableString($member['html_url'] ?? null),
        ];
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
     * @return array<int, array{login: string, name: string}>
     */
    private function listOrganizations(GiteaClient $client): array
    {
        $organizations = [];

        for ($page = 1; ; $page++) {
            $pageOrganizations = $client->listOrganizations($page, self::GITEA_PAGE_SIZE) ?? [];

            foreach ($pageOrganizations as $organization) {
                $login = $organization['username'] ?? $organization['login'] ?? null;

                if (! is_string($login) || trim($login) === '') {
                    throw new RuntimeException('Gitea returned an organization without a login.');
                }

                $organizations[] = [
                    'login' => $login,
                    'name' => (string) ($organization['full_name'] ?? $organization['name'] ?? $login),
                ];
            }

            if (count($pageOrganizations) < self::GITEA_PAGE_SIZE) {
                break;
            }
        }

        return $organizations;
    }

    /**
     * @param  array<int, string>  $organizations
     * @return array<int, array{fullName: string, name: string, private: bool, description: string|null, url: string|null}>
     */
    public function listRepositoriesForWorkspace(User $user, string $workspaceId, array $organizations): array
    {
        $this->permissions->requireMembership($user, $workspaceId);

        return collect($organizations)
            ->flatMap(fn (string $organization): array => $this->listSharedOrganizationRepos($organization))
            ->unique('fullName')
            ->values()
            ->all();
    }

    /**
     * @param  array<int, string>  $organizations
     * @return array<int, array{fullName: string, name: string, private: bool, description: string|null, url: string|null}>
     */
    public function listRepositoriesForCard(User $user, string $cardId, array $organizations): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);
        $repository = $this->workspaceRepo($workspaceId);
        $this->assertRepositoryOwner($repository['owner'], $organizations);

        $repo = $this->clientForUser($user)->getRepo($repository['owner'], $repository['repo']);

        if ($repo === null) {
            throw new ApiException(404, 'Repo Gitea workspace tidak ditemukan.');
        }

        return [[
            'fullName' => (string) ($repo['full_name'] ?? "{$repository['owner']}/{$repository['repo']}"),
            'name' => (string) ($repo['name'] ?? $repository['repo']),
            'private' => (bool) ($repo['private'] ?? false),
            'description' => is_string($repo['description'] ?? null) ? $repo['description'] : null,
            'url' => is_string($repo['html_url'] ?? null) ? $repo['html_url'] : null,
        ]];
    }

    /**
     * @return array<int, array{fullName: string, name: string, private: bool, description: string|null, url: string|null, avatarUrl: string|null, defaultBranch: string|null, createdAt: string|null}>
     */
    private function listOrganizationRepositories(GiteaClient $client, string $organization): array
    {
        $repositories = [];

        for ($page = 1; ; $page++) {
            $pageRepositories = $client->listOrganizationRepos(
                $organization,
                $page,
                self::GITEA_PAGE_SIZE,
            ) ?? [];

            foreach ($pageRepositories as $repository) {
                $repositories[] = [
                    'fullName' => $repository['full_name'],
                    'name' => $repository['name'],
                    'private' => (bool) ($repository['private'] ?? false),
                    'description' => $repository['description'] ?? null,
                    'url' => $repository['html_url'] ?? null,
                    'defaultBranch' => is_string($repository['default_branch'] ?? null) && $repository['default_branch'] !== ''
                        ? $repository['default_branch']
                        : null,
                    'createdAt' => is_string($repository['created_at'] ?? null) ? $repository['created_at'] : null,
                    // Utamakan avatar khusus repo; baru fallback ke avatar owner/org.
                    'avatarUrl' => is_string($repository['avatar_url'] ?? null) && $repository['avatar_url'] !== ''
                        ? $repository['avatar_url']
                        : (is_string($repository['owner']['avatar_url'] ?? null) ? $repository['owner']['avatar_url'] : null),
                ];
            }

            if (count($pageRepositories) < self::GITEA_PAGE_SIZE) {
                break;
            }
        }

        return $repositories;
    }

    private function sharedClient(): GiteaClient
    {
        $token = $this->sharedAccountToken();

        if ($token === null) {
            throw new ApiException(409, 'Akun Gitea Superadmin belum terhubung.');
        }

        return new GiteaClient($token);
    }

    private function sharedAccountToken(?GiteaSetting $setting = null): ?string
    {
        $setting ??= GiteaSetting::query()->find(1);
        $token = $setting?->gitea_oauth_access_token;

        if ($setting === null) {
            return null;
        }

        if (
            is_string($token)
            && filled($token)
            && ($setting->gitea_oauth_expires_at === null
                || $setting->gitea_oauth_expires_at->isFuture())
        ) {
            return $token;
        }

        if ($setting->gitea_oauth_refresh_token !== null) {
            return app(GiteaOAuthService::class)->refreshSharedAccount($setting);
        }

        return null;
    }

    /**
     * PR ikut terbawa endpoint issues Gitea, jadi difilter keluar.
     *
     * @return array<int, array{number: int, title: string, state: string}>
     */
    public function listRepoIssues(
        User $user,
        string $owner,
        string $repo,
        string $state,
        string $cardId,
    ): array {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);
        $workspaceRepo = $this->workspaceRepo($workspaceId);

        if ($workspaceRepo['owner'] !== $owner || $workspaceRepo['repo'] !== $repo) {
            throw new ApiException(403, 'Repo issue tidak terhubung ke workspace kartu ini.');
        }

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
        $this->permissions->requireContributor($user, $workspaceId);

        $owner = $data['owner'];
        $repo = $data['repo'];
        $workspaceRepo = $this->workspaceRepo($workspaceId);

        if ($workspaceRepo['owner'] !== $owner || $workspaceRepo['repo'] !== $repo) {
            throw new ApiException(403, 'Repo tersebut tidak terhubung ke workspace kartu ini.');
        }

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
        $this->permissions->requireContributor($user, $workspaceId);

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
        $this->permissions->requireContributor($user, $workspaceId);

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

                // Issue baru di Gitea otomatis menjadi card di status "To Do".
                if (($payload['action'] ?? null) === 'opened') {
                    foreach ($this->autoImportIssue($issue, $repo) as $cardId) {
                        $results[] = $cardId;
                    }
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
     * Buat card di status "To Do" untuk setiap board yang repo-nya cocok
     * dengan issue Gitea yang baru dibuka. Anti-duplikat via GiteaLink.
     *
     * @param  array<string, mixed>  $issue
     * @param  array<string, mixed>  $repo
     * @return array<int, string> ID card yang dibuat
     */
    private function autoImportIssue(array $issue, array $repo): array
    {
        $owner = $repo['owner']['login'] ?? $repo['owner']['name'] ?? null;
        $repoName = $repo['name'] ?? null;
        $issueNumber = (int) ($issue['number'] ?? 0);

        if (! is_string($owner) || ! is_string($repoName) || $issueNumber === 0) {
            return [];
        }

        $workspaces = Workspace::query()
            ->where('gitea_repo_owner', $owner)
            ->where('gitea_repo_name', $repoName)
            ->get();

        $createdCardIds = [];

        foreach ($workspaces as $workspace) {
            $boards = Board::query()
                ->where('workspace_id', $workspace->id)
                ->whereNull('archived_at')
                ->get();

            foreach ($boards as $board) {
                $alreadyLinked = GiteaLink::query()
                    ->where('gitea_issue_id', $issueNumber)
                    ->where('gitea_repo_owner', $owner)
                    ->where('gitea_repo_name', $repoName)
                    ->whereHas('card.status', fn ($query) => $query->where('board_id', $board->id))
                    ->exists();

                if ($alreadyLinked) {
                    continue;
                }

                $status = BoardStatus::query()
                    ->where('board_id', $board->id)
                    ->whereRaw('LOWER(title) = ?', ['to do'])
                    ->first()
                    ?? BoardStatus::query()
                        ->where('board_id', $board->id)
                        ->orderBy('position')
                        ->first();

                if ($status === null) {
                    continue;
                }

                $card = DB::transaction(function () use ($status, $issue, $issueNumber, $owner, $repoName): Card {
                    // Kunci baris status agar posisi card impor tidak bentrok
                    // ketika beberapa webhook diproses bersamaan.
                    DB::table('statuses')->where('id', $status->id)->lockForUpdate()->first();

                    $position = (Card::query()->where('status_id', $status->id)->max('position') ?? -1) + 1;

                    $card = Card::create([
                        'title' => (string) ($issue['title'] ?? 'Issue Gitea'),
                        'description' => $issue['body'] ?? null,
                        'status_id' => $status->id,
                        'position' => $position,
                        'source' => 'gitea',
                        'created_by_id' => null,
                        'creator_role' => null,
                    ]);

                    GiteaLink::create([
                        'card_id' => $card->id,
                        'gitea_issue_id' => $issueNumber,
                        'gitea_repo_owner' => $owner,
                        'gitea_repo_name' => $repoName,
                        'gitea_issue_title' => $issue['title'] ?? null,
                        'gitea_issue_state' => $issue['state'] ?? null,
                        'last_synced_at' => now(),
                    ]);

                    ActivityLog::create([
                        'card_id' => $card->id,
                        'user_id' => null,
                        'action' => 'gitea_imported',
                        'metadata' => [
                            'issueNumber' => $issueNumber,
                            'repo' => "{$owner}/{$repoName}",
                            'auto' => true,
                        ],
                    ]);

                    return $card;
                });

                $createdCardIds[] = $card->id;
            }
        }

        return $createdCardIds;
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
            ->whereHas('card.status', fn ($query) => $query->where('board_id', $boardId))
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
            'issues' => $this->listRepoIssues($user, $owner, $repo, $state, $cardId),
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

        // Ikuti branch default repo di Gitea (main/master/ lainnya), bukan
        // hardcode "main".
        $resolvedBranch = $branch ?: $client->defaultBranch($owner, $repo);
        $commits = $client->listCommits($owner, $repo, $resolvedBranch, $safeLimit, $safePage) ?? [];

        return [
            'owner' => $owner,
            'repo' => $repo,
            'branch' => $resolvedBranch,
            'page' => $safePage,
            'limit' => $safeLimit,
            'hasMore' => count($commits) === $safeLimit,
            'commits' => array_map(function (array $commit) use ($resolvedBranch): array {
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
                    'branch' => $resolvedBranch,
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
     * @param  array<int, string>  $organizations
     */
    private function assertRepositoryOwner(string $owner, array $organizations): void
    {
        foreach ($organizations as $organization) {
            if (strcasecmp($owner, $organization) === 0) {
                return;
            }
        }

        throw new ApiException(403, 'Repo workspace bukan milik organisasi Gitea yang dikonfigurasi.');
    }

    /**
     * Push dokumen wiki ke repo Gitea workspace.
     *
     * @return array<string, mixed>|null
     */
    public function pushDocToGiteaWiki(Doc $doc, User $user): ?array
    {
        $this->permissions->requireContributor($user, $doc->workspace_id);

        $workspace = Workspace::find($doc->workspace_id);

        if ($workspace === null || blank($workspace->gitea_repo_owner) || blank($workspace->gitea_repo_name)) {
            throw new ApiException(400, 'Workspace belum terhubung ke repo Gitea');
        }

        $client = $this->clientForUser($user);

        return $client->createWikiPage($workspace->gitea_repo_owner, $workspace->gitea_repo_name, [
            'title' => $doc->title,
            'content_base64' => base64_encode($doc->content),
            'message' => "Sync dari Sprintly: {$doc->title}",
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
        $body = $rawBody !== '' ? $rawBody : (json_encode($payload) ?: '');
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
