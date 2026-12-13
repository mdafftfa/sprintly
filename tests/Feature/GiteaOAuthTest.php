<?php

use App\Exceptions\ApiException;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Services\GiteaService;
use App\Support\Jwt;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

it('syncs the name username and photo from Gitea on login', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'gitea-access-token',
            'refresh_token' => 'gitea-refresh-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 42,
            'login' => 'updated-login',
            'full_name' => 'Updated Display Name',
            'email' => 'person@example.com',
            'avatar_url' => 'https://gitea.test/updated-avatar.png',
        ]),
    ]);

    $user = User::factory()->create([
        'email' => 'person@example.com',
        'name' => 'Old Display Name',
        'gitea_username' => 'old-login',
        'gitea_oauth_id' => '42',
        'avatar_url' => 'https://gitea.test/old-avatar.png',
    ]);

    Cache::put('gitea-oauth-state:valid-state', true, now()->addMinutes(5));

    $response = $this->get('/api/gitea/callback?code=oauth-code&state=valid-state');

    $response->assertRedirect();
    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'email' => 'person@example.com',
        'name' => 'Updated Display Name',
        'gitea_username' => 'updated-login',
        'avatar_url' => 'https://gitea.test/updated-avatar.png',
    ]);

    expect($user->refresh()->gitea_oauth_access_token)->toBe('gitea-access-token');
    expect($user->gitea_oauth_refresh_token)->toBe('gitea-refresh-token');
    expect($user->gitea_oauth_expires_at)->not->toBeNull();

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('user.hasGiteaAccess', true);
});

it('uses a stored OAuth access token for Gitea API requests', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/user' => Http::response([
            'login' => 'gitea-user',
        ]),
    ]);

    $user = User::factory()->create([
        'gitea_oauth_access_token' => 'oauth-access-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);

    app(GiteaService::class)->clientForUser($user)->testConnection();

    Http::assertSent(fn (Request $request): bool => $request->url() === 'https://gitea.test/api/v1/user'
        && $request->hasHeader('Authorization', 'Bearer oauth-access-token'));
});

it('refreshes the shared Gitea OAuth token when it expires', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'refreshed-shared-token',
            'refresh_token' => 'rotated-refresh-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'login' => 'superadmin',
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'expired-shared-token';
    $setting->gitea_oauth_refresh_token = 'valid-refresh-token';
    $setting->gitea_oauth_expires_at = now()->subMinute();
    $setting->save();

    $user = User::factory()->create([
        'gitea_pat' => 'user-specific-token',
    ]);

    app(GiteaService::class)->clientForUser($user)->testConnection();

    Http::assertSent(fn (Request $request): bool => $request->url() === 'https://gitea.test/login/oauth/access_token'
        && $request->data()['grant_type'] === 'refresh_token'
        && $request->data()['refresh_token'] === 'valid-refresh-token');
    Http::assertSent(fn (Request $request): bool => $request->url() === 'https://gitea.test/api/v1/user'
        && $request->hasHeader('Authorization', 'Bearer refreshed-shared-token'));

    expect($setting->refresh()->gitea_oauth_access_token)->toBe('refreshed-shared-token');
    expect($setting->gitea_oauth_refresh_token)->toBe('rotated-refresh-token');
});

it('does not fall back to personal Gitea credentials when the shared account is expired', function () {
    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->organization = 'yakuzaa';
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'expired-shared-token';
    $setting->gitea_oauth_expires_at = now()->subMinute();
    $setting->save();

    $user = User::factory()->create([
        'gitea_pat' => 'user-specific-token',
    ]);

    expect(fn () => app(GiteaService::class)->clientForUser($user))
        ->toThrow(ApiException::class);
});

it('requires authentication before starting a Gitea account connection', function () {
    $this->postJson('/api/auth/gitea/link/authorize')
        ->assertUnauthorized()
        ->assertJsonPath('error', 'Missing or invalid authorization header');
});

it('connects Gitea OAuth credentials to the authenticated Sprintly user', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'linked-access-token',
            'refresh_token' => 'linked-refresh-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 84,
            'login' => 'linked-gitea-user',
            'full_name' => 'Gitea Display Name',
            'email' => 'different@example.com',
            'avatar_url' => 'https://gitea.test/avatar.png',
        ]),
    ]);

    $user = User::factory()->create([
        'name' => 'Sprintly Account Name',
        'email' => 'sprintly@example.com',
    ]);
    $authorizeResponse = $this->withToken(Jwt::sign($user))
        ->postJson('/api/auth/gitea/link/authorize');

    $authorizeResponse->assertOk()->assertJsonStructure(['url']);
    parse_str((string) parse_url($authorizeResponse->json('url'), PHP_URL_QUERY), $query);
    $state = $query['state'] ?? null;
    expect(is_string($state) && str_starts_with($state, 'link_'))->toBeTrue();

    $this->get('/api/gitea/callback?'.http_build_query([
        'code' => 'oauth-code',
        'state' => $state,
    ]))->assertRedirect(route('settings', ['gitea_link_state' => $state]));

    $linkResponse = $this->withToken(Jwt::sign($user))
        ->postJson('/api/auth/gitea/link/callback', ['state' => $state]);

    $linkResponse->assertOk()
        ->assertJsonPath('user.hasGiteaAccess', true)
        ->assertJsonPath('user.giteaUsername', 'linked-gitea-user');

    $this->withToken(Jwt::sign($user))
        ->postJson('/api/auth/gitea/link/callback', ['state' => $state])
        ->assertUnprocessable();

    expect($user->refresh()->only([
        'name',
        'gitea_oauth_id',
        'gitea_username',
        'gitea_oauth_access_token',
        'gitea_oauth_refresh_token',
    ]))->toMatchArray([
        'name' => 'Sprintly Account Name',
        'gitea_oauth_id' => '84',
        'gitea_username' => 'linked-gitea-user',
        'gitea_oauth_access_token' => 'linked-access-token',
        'gitea_oauth_refresh_token' => 'linked-refresh-token',
    ]);
});

it('rejects a Gitea account already linked to another Sprintly user', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'linked-access-token',
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 42,
            'login' => 'existing-gitea-user',
            'full_name' => 'Existing Gitea User',
        ]),
    ]);

    $linkedUser = User::factory()->create(['gitea_oauth_id' => '42']);
    $user = User::factory()->create();
    Cache::put(
        'gitea-oauth-link-state:link_conflict',
        ['user_id' => $user->id],
        now()->addMinutes(5),
    );

    $this->get('/api/gitea/callback?code=oauth-code&state=link_conflict')
        ->assertRedirect(route('settings', ['gitea_link_state' => 'link_conflict']));

    $this->withToken(Jwt::sign($user))
        ->postJson('/api/auth/gitea/link/callback', ['state' => 'link_conflict'])
        ->assertStatus(409)
        ->assertJsonPath('error', 'Akun Gitea ini sudah terhubung ke pengguna Sprintly lain.');

    expect($user->refresh()->gitea_oauth_id)->toBeNull();
    expect($linkedUser->refresh()->gitea_oauth_id)->toBe('42');
});

it('does not link a Gitea account to a different Sprintly user', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'linked-access-token',
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 84,
            'login' => 'linked-gitea-user',
        ]),
    ]);

    $owner = User::factory()->create();
    $differentUser = User::factory()->create();
    Cache::put(
        'gitea-oauth-link-state:link_owned',
        ['user_id' => $owner->id],
        now()->addMinutes(5),
    );
    $this->get('/api/gitea/callback?code=oauth-code&state=link_owned')
        ->assertRedirect(route('settings', ['gitea_link_state' => 'link_owned']));

    $this->withToken(Jwt::sign($differentUser))
        ->postJson('/api/auth/gitea/link/callback', ['state' => 'link_owned'])
        ->assertUnprocessable();

    $this->withToken(Jwt::sign($owner))
        ->postJson('/api/auth/gitea/link/callback', ['state' => 'link_owned'])
        ->assertOk()
        ->assertJsonPath('user.giteaUsername', 'linked-gitea-user');

    expect($owner->refresh()->gitea_oauth_id)->toBe('84');
    expect($differentUser->refresh()->gitea_oauth_id)->toBeNull();
});

it('stores a superadmin Gitea OAuth connection as the shared organization account', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'superadmin-shared-token',
            'refresh_token' => 'superadmin-refresh-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 912,
            'login' => 'sprintly-owner',
            'full_name' => 'Sprintly Owner',
        ]),
    ]);

    $role = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $role->id]);
    Cache::put(
        'gitea-oauth-link-state:link_superadmin',
        ['user_id' => $superAdmin->id],
        now()->addMinutes(5),
    );
    Cache::put('gitea-oauth-link-code:link_superadmin', 'oauth-code', now()->addMinutes(2));

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/auth/gitea/link/callback', ['state' => 'link_superadmin'])
        ->assertOk()
        ->assertJsonPath('user.giteaUsername', 'sprintly-owner')
        ->assertJsonMissingPath('user.gitea_oauth_access_token');

    $sharedSetting = GiteaSetting::query()->findOrFail(1);
    expect($sharedSetting->gitea_username)->toBe('sprintly-owner');
    expect($sharedSetting->gitea_oauth_access_token)->toBe('superadmin-shared-token');
    expect($sharedSetting->gitea_oauth_refresh_token)->toBe('superadmin-refresh-token');

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson('/api/dashboard/super-admin/gitea/status')
        ->assertOk()
        ->assertJsonPath('connected', true)
        ->assertJsonPath('giteaUsername', 'sprintly-owner');
});

it('lets a superadmin use a Gitea account linked to another Sprintly user without relinking that user', function () {
    config([
        'taskmanager.gitea.base_url' => 'https://gitea.test',
        'taskmanager.gitea.oauth.client_id' => 'oauth-client-id',
        'taskmanager.gitea.oauth.client_secret' => 'oauth-client-secret',
        'taskmanager.gitea.oauth.redirect_uri' => 'http://localhost:8000/api/gitea/callback',
    ]);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'shared-account-token',
            'refresh_token' => 'shared-refresh-token',
            'expires_in' => 3600,
        ]),
        'https://gitea.test/api/v1/user' => Http::response([
            'id' => 42,
            'login' => 'existing-gitea-user',
            'full_name' => 'Existing Gitea User',
        ]),
    ]);

    $linkedUser = User::factory()->create([
        'gitea_oauth_id' => '42',
        'gitea_username' => 'existing-gitea-user',
        'gitea_oauth_access_token' => 'existing-user-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);
    $superAdminRole = Role::factory()->create([
        'name' => 'super_admin',
        'permissions' => ['*'],
    ]);
    $superAdmin = User::factory()->create(['role_id' => $superAdminRole->id]);
    Cache::put(
        'gitea-oauth-link-state:link_shared_account',
        ['user_id' => $superAdmin->id],
        now()->addMinutes(5),
    );
    Cache::put('gitea-oauth-link-code:link_shared_account', 'oauth-code', now()->addMinutes(2));

    $this->get('/api/gitea/callback?code=oauth-code&state=link_shared_account')
        ->assertRedirect(route('settings', ['gitea_link_state' => 'link_shared_account']));

    $this->withToken(Jwt::sign($superAdmin))
        ->postJson('/api/auth/gitea/link/callback', ['state' => 'link_shared_account'])
        ->assertOk()
        ->assertJsonPath('user.hasGiteaAccess', false);

    $setting = GiteaSetting::query()->findOrFail(1);
    expect($setting->gitea_oauth_id)->toBe('42');
    expect($setting->gitea_username)->toBe('existing-gitea-user');
    expect($setting->gitea_oauth_access_token)->toBe('shared-account-token');
    expect($setting->gitea_oauth_refresh_token)->toBe('shared-refresh-token');
    expect($superAdmin->refresh()->gitea_oauth_id)->toBeNull();
    expect($linkedUser->refresh()->gitea_oauth_id)->toBe('42');
    expect($linkedUser->gitea_oauth_access_token)->toBe('existing-user-token');
});

it('returns a friendly settings redirect when an account-link state is invalid', function () {
    Http::preventStrayRequests();

    $this->get('/api/gitea/callback?code=oauth-code&state=link_expired')
        ->assertRedirect(route('settings', ['gitea_error' => 'invalid_state']));
});
