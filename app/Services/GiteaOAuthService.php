<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Role;
use App\Models\User;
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

        $params = http_build_query([
            'client_id' => config('taskmanager.gitea.oauth.client_id'),
            'redirect_uri' => config('taskmanager.gitea.oauth.redirect_uri'),
            'response_type' => 'code',
            'state' => $state,
        ]);

        return rtrim((string) config('taskmanager.gitea.base_url'), '/')
            .'/login/oauth/authorize?'.$params;
    }

    public function loginOrRegisterViaGitea(string $code, string $state): User
    {
        if (! Cache::pull('gitea-oauth-state:'.$state)) {
            throw new ApiException(
                401,
                'State OAuth tidak valid atau sudah kedaluwarsa, coba login lagi',
            );
        }

        $accessToken = $this->exchangeCodeForToken($code);
        $profile = $this->fetchGiteaProfile($accessToken);

        return $this->findOrCreateUserFromProfile($profile);
    }

    private function exchangeCodeForToken(string $code): string
    {
        $base = rtrim((string) config('taskmanager.gitea.base_url'), '/');

        $response = Http::acceptJson()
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

        $accessToken = $response->json('access_token');

        if (! is_string($accessToken) || $accessToken === '') {
            throw new RuntimeException('Gitea OAuth tidak mengembalikan access token');
        }

        return $accessToken;
    }

    /**
     * @return array<string, mixed>
     */
    private function fetchGiteaProfile(string $accessToken): array
    {
        $base = rtrim((string) config('taskmanager.gitea.base_url'), '/');

        $response = Http::withToken($accessToken)->acceptJson()->get($base.'/api/v1/user');

        if ($response->failed()) {
            throw new RuntimeException(sprintf('Gagal mengambil profil Gitea (%d)', $response->status()));
        }

        return (array) $response->json();
    }

    /**
     * @param  array<string, mixed>  $profile
     */
    private function findOrCreateUserFromProfile(array $profile): User
    {
        $giteaOAuthId = (string) $profile['id'];
        $profileAttributes = $this->profileAttributes($profile);

        $user = User::where('gitea_oauth_id', $giteaOAuthId)->first();

        if ($user !== null) {
            $user->update($profileAttributes);

            return $user->refresh();
        }

        $email = $profile['email'] ?? null;

        if (is_string($email) && $email !== '') {
            $existingByEmail = User::where('email', $email)->first();

            if ($existingByEmail !== null) {
                $existingByEmail->update([
                    'gitea_oauth_id' => $giteaOAuthId,
                    ...$profileAttributes,
                ]);

                return $existingByEmail->refresh();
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
