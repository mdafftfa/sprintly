<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Login/register via Gitea OAuth2. State disimpan di cache selama 5 menit
 * untuk proteksi CSRF (pengganti Map in-memory di backend Express).
 */
class GiteaOAuthService
{
    public function buildAuthorizeUrl(): string
    {
        $this->assertConfigured();

        $state = bin2hex(random_bytes(16));
        Cache::put('gitea-oauth-state:'.$state, true, now()->addMinutes(5));

        return $this->authorizeUrl($state);
    }

    public function buildAccountLinkAuthorizeUrl(User $user): string
    {
        $this->assertConfigured();

        $state = 'link_'.bin2hex(random_bytes(16));
        Cache::put('gitea-oauth-link-state:'.$state, ['user_id' => $user->id], now()->addMinutes(5));

        return $this->authorizeUrl($state);
    }

    public function stageAccountLinkCode(string $code, string $state): bool
    {
        if (! Cache::has('gitea-oauth-link-state:'.$state)) {
            return false;
        }

        Cache::put('gitea-oauth-link-code:'.$state, $code, now()->addMinutes(2));

        return true;
    }

    public function linkAccountViaGitea(User $user, string $state): ?User
    {
        $linkState = Cache::get('gitea-oauth-link-state:'.$state);

        if (! is_array($linkState) || ($linkState['user_id'] ?? null) !== $user->id) {
            return null;
        }

        $linkState = Cache::pull('gitea-oauth-link-state:'.$state);
        $code = Cache::pull('gitea-oauth-link-code:'.$state);

        if (! is_array($linkState)
            || ($linkState['user_id'] ?? null) !== $user->id
            || ! is_string($code)
            || $code === '') {
            return null;
        }

        $tokenData = $this->exchangeCodeForToken($code);
        $profile = $this->fetchGiteaProfile($tokenData['access_token']);
        $giteaOAuthId = $this->giteaOAuthId($profile);
        $linkedUser = User::where('gitea_oauth_id', $giteaOAuthId)->first();
        $isSuperAdmin = $user->role?->name === 'super_admin';

        if ($linkedUser !== null && $linkedUser->isNot($user)) {
            if (! $isSuperAdmin) {
                throw new ApiException(409, 'Akun Gitea ini sudah terhubung ke pengguna Sprintly lain.');
            }

            $this->storeSharedAccountCredentials($giteaOAuthId, $profile, $tokenData);

            return $user->refresh();
        }

        $profileAttributes = $this->profileAttributes($profile);

        $user->forceFill([
            'gitea_oauth_id' => $giteaOAuthId,
            'gitea_username' => $profileAttributes['gitea_username'],
            'avatar_url' => $profileAttributes['avatar_url'],
            ...$this->oauthCredentials($tokenData),
        ])->save();

        if ($isSuperAdmin) {
            $this->storeSharedAccountCredentials($giteaOAuthId, $profile, $tokenData);
        }

        return $user->refresh();
    }

    public function refreshSharedAccount(GiteaSetting $setting): string
    {
        $refreshToken = $setting->gitea_oauth_refresh_token;

        if (! is_string($refreshToken) || $refreshToken === '') {
            throw new ApiException(401, 'Koneksi Gitea Superadmin kedaluwarsa. Hubungkan ulang akun Gitea.');
        }

        $this->assertConfigured();
        $base = rtrim((string) config('taskmanager.gitea.base_url'), '/');
        $response = Http::connectTimeout(3)
            ->timeout(10)
            ->acceptJson()
            ->withHeaders(['Content-Type' => 'application/json'])
            ->post($base.'/login/oauth/access_token', [
                'client_id' => config('taskmanager.gitea.oauth.client_id'),
                'client_secret' => config('taskmanager.gitea.oauth.client_secret'),
                'refresh_token' => $refreshToken,
                'grant_type' => 'refresh_token',
            ]);

        if ($response->failed()) {
            throw new ApiException(401, 'Koneksi Gitea Superadmin kedaluwarsa. Hubungkan ulang akun Gitea.');
        }

        $tokenData = (array) $response->json();
        $accessToken = $tokenData['access_token'] ?? null;

        if (! is_string($accessToken) || $accessToken === '') {
            throw new RuntimeException('Gitea OAuth refresh tidak mengembalikan access token');
        }

        $credentials = $this->oauthCredentials([
            'access_token' => $accessToken,
            'refresh_token' => $tokenData['refresh_token'] ?? null,
            'expires_in' => $tokenData['expires_in'] ?? null,
        ]);
        $setting->forceFill([
            ...$credentials,
            'gitea_oauth_refresh_token' => $credentials['gitea_oauth_refresh_token'] ?? $refreshToken,
        ])->save();

        return $accessToken;
    }

    public function loginOrRegisterViaGitea(string $code, string $state): User
    {
        if (! Cache::pull('gitea-oauth-state:'.$state)) {
            throw new ApiException(
                401,
                'State OAuth tidak valid atau sudah kedaluwarsa, coba login lagi',
            );
        }

        $tokenData = $this->exchangeCodeForToken($code);
        $profile = $this->fetchGiteaProfile($tokenData['access_token']);
        $this->ensureOrganizationMembership($profile);
        $user = $this->findOrCreateUserFromProfile($profile);

        $user->forceFill($this->oauthCredentials($tokenData))->save();

        return $user->refresh();
    }

    private function authorizeUrl(string $state): string
    {
        $params = http_build_query([
            'client_id' => config('taskmanager.gitea.oauth.client_id'),
            'redirect_uri' => config('taskmanager.gitea.oauth.redirect_uri'),
            'response_type' => 'code',
            'state' => $state,
        ]);

        return rtrim((string) config('taskmanager.gitea.base_url'), '/')
            .'/login/oauth/authorize?'.$params;
    }

    /**
     * @return array{access_token: string, refresh_token?: mixed, expires_in?: mixed}
     */
    private function exchangeCodeForToken(string $code): array
    {
        $base = rtrim((string) config('taskmanager.gitea.base_url'), '/');

        $response = Http::connectTimeout(3)
            ->timeout(10)
            ->acceptJson()
            ->withHeaders(['Content-Type' => 'application/json'])
            ->post($base.'/login/oauth/access_token', [
                'client_id' => config('taskmanager.gitea.oauth.client_id'),
                'client_secret' => config('taskmanager.gitea.oauth.client_secret'),
                'code' => $code,
                'grant_type' => 'authorization_code',
                'redirect_uri' => config('taskmanager.gitea.oauth.redirect_uri'),
            ]);

        if ($response->failed()) {
            throw new RuntimeException(sprintf(
                'Gitea OAuth token exchange gagal (%d): %s',
                $response->status(),
                substr($response->body(), 0, 200),
            ));
        }

        $tokenData = (array) $response->json();
        $accessToken = $tokenData['access_token'] ?? null;

        if (! is_string($accessToken) || $accessToken === '') {
            throw new RuntimeException('Gitea OAuth tidak mengembalikan access token');
        }

        return [
            'access_token' => $accessToken,
            'refresh_token' => $tokenData['refresh_token'] ?? null,
            'expires_in' => $tokenData['expires_in'] ?? null,
        ];
    }

    /**
     * @param  array{access_token: string, refresh_token?: mixed, expires_in?: mixed}  $tokenData
     * @return array{
     *     gitea_oauth_access_token: string,
     *     gitea_oauth_refresh_token: ?string,
     *     gitea_oauth_expires_at: CarbonImmutable|null
     * }
     */
    private function oauthCredentials(array $tokenData): array
    {
        $expiresIn = $tokenData['expires_in'] ?? null;
        $refreshToken = $tokenData['refresh_token'] ?? null;

        return [
            'gitea_oauth_access_token' => $tokenData['access_token'],
            'gitea_oauth_refresh_token' => is_string($refreshToken) ? $refreshToken : null,
            'gitea_oauth_expires_at' => is_numeric($expiresIn)
                ? now()->addSeconds((int) $expiresIn)
                : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $profile
     * @param  array{access_token: string, refresh_token?: mixed, expires_in?: mixed}  $tokenData
     */
    private function storeSharedAccountCredentials(string $giteaOAuthId, array $profile, array $tokenData): void
    {
        $setting = GiteaSetting::query()->find(1);

        if ($setting === null) {
            $setting = new GiteaSetting;
            $setting->id = 1;
        }

        $setting->forceFill([
            'gitea_oauth_id' => $giteaOAuthId,
            'gitea_username' => $this->profileAttributes($profile)['gitea_username'],
            ...$this->oauthCredentials($tokenData),
        ])->save();
    }

    /**
     * @return array<string, mixed>
     */
    private function fetchGiteaProfile(string $accessToken): array
    {
        $base = rtrim((string) config('taskmanager.gitea.base_url'), '/');

        $response = Http::connectTimeout(3)
            ->timeout(10)
            ->withToken($accessToken)
            ->acceptJson()
            ->get($base.'/api/v1/user');

        if ($response->failed()) {
            throw new RuntimeException(sprintf('Gagal mengambil profil Gitea (%d)', $response->status()));
        }

        return (array) $response->json();
    }

    /**
     * @param  array<string, mixed>  $profile
     */
    private function giteaOAuthId(array $profile): string
    {
        $id = $profile['id'] ?? null;

        if ((! is_int($id) && ! is_string($id)) || (string) $id === '') {
            throw new RuntimeException('Profil Gitea tidak mengembalikan ID pengguna');
        }

        return (string) $id;
    }

    /**
     * Tolak login Gitea bila akun belum menjadi anggota organisasi Gitea yang
     * dipilih Superadmin. Akun Superadmin lokal dikecualikan agar tetap bisa
     * mengatur organisasi.
     *
     * @param  array<string, mixed>  $profile
     */
    private function ensureOrganizationMembership(array $profile): void
    {
        $giteaOAuthId = $this->giteaOAuthId($profile);
        $email = $profile['email'] ?? null;
        $existing = User::where('gitea_oauth_id', $giteaOAuthId)->first();

        if ($existing === null && is_string($email) && $email !== '') {
            $existing = User::where('email', $email)->first();
        }

        // Akun yang disiapkan Super Admin dengan username Gitea yang sama harus
        // dikenali agar status nonaktif tetap berlaku dan tidak dibuat ulang.
        if ($existing === null) {
            $login = $profile['login'] ?? null;

            if (is_string($login) && $login !== '') {
                $existing = User::query()
                    ->whereNull('gitea_oauth_id')
                    ->whereRaw('LOWER(gitea_username) = ?', [mb_strtolower($login)])
                    ->first();
            }
        }

        if ($existing !== null && ! $existing->is_active) {
            throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
        }

        if ($existing?->role?->name === 'super_admin') {
            return;
        }

        $login = $profile['login'] ?? null;

        app(GiteaService::class)->requireConfiguredOrganizationMembership(
            is_string($login) ? $login : null,
            is_string($email) ? $email : null,
        );
    }

    /**
     * @param  array<string, mixed>  $profile
     */
    private function findOrCreateUserFromProfile(array $profile): User
    {
        $giteaOAuthId = $this->giteaOAuthId($profile);
        $profileAttributes = $this->profileAttributes($profile);

        $user = User::where('gitea_oauth_id', $giteaOAuthId)->first();

        if ($user !== null) {
            if (! $user->is_active) {
                throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
            }

            $user->update($profileAttributes);

            return $user->refresh();
        }

        $email = $profile['email'] ?? null;

        if (is_string($email) && $email !== '') {
            $existingByEmail = User::where('email', $email)->first();

            if ($existingByEmail !== null) {
                if (! $existingByEmail->is_active) {
                    throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
                }

                $existingByEmail->update([
                    'gitea_oauth_id' => $giteaOAuthId,
                    ...$profileAttributes,
                ]);

                return $existingByEmail->refresh();
            }
        }

        // Email berbeda atau disembunyikan: tautkan ke akun yang sudah disiapkan
        // Super Admin berdasarkan username Gitea agar tidak membuat akun ganda.
        $login = $profile['login'] ?? null;

        if (is_string($login) && $login !== '') {
            $existingByLogin = User::query()
                ->whereNull('gitea_oauth_id')
                ->whereRaw('LOWER(gitea_username) = ?', [mb_strtolower($login)])
                ->first();

            if ($existingByLogin !== null) {
                if (! $existingByLogin->is_active) {
                    throw new ApiException(403, 'Akun ini dinonaktifkan. Hubungi Superadmin.');
                }

                $existingByLogin->update([
                    'gitea_oauth_id' => $giteaOAuthId,
                    ...$profileAttributes,
                ]);

                return $existingByLogin->refresh();
            }
        }

        return User::create([
            'role_id' => Role::defaultId(),
            'email' => is_string($email) && $email !== ''
                ? $email
                : $profileAttributes['gitea_username'].'@gitea.local',
            'password_hash' => null,
            'gitea_oauth_id' => $giteaOAuthId,
            ...$profileAttributes,
        ]);
    }

    /**
     * @param  array<string, mixed>  $profile
     * @return array{name: string, gitea_username: string, avatar_url: ?string}
     */
    private function profileAttributes(array $profile): array
    {
        $login = $profile['login'] ?? null;
        $login = is_string($login) && $login !== '' ? $login : 'gitea-user';

        $fullName = $profile['full_name'] ?? null;
        $fullName = is_string($fullName) ? trim($fullName) : '';

        $avatarUrl = $profile['avatar_url'] ?? null;
        $avatarUrl = is_string($avatarUrl) && $avatarUrl !== '' ? $avatarUrl : null;

        return [
            'name' => $fullName !== '' ? $fullName : $login,
            'gitea_username' => $login,
            'avatar_url' => $avatarUrl,
        ];
    }

    private function assertConfigured(): void
    {
        $oauth = config('taskmanager.gitea.oauth');

        if (blank($oauth['client_id']) || blank($oauth['client_secret']) || blank($oauth['redirect_uri'])) {
            throw new ApiException(
                500,
                'Login Gitea belum dikonfigurasi di server (GITEA_OAUTH_CLIENT_ID / CLIENT_SECRET / REDIRECT_URI belum diisi)',
            );
        }
    }
}
