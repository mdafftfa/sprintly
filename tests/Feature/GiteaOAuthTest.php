<?php

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

it('syncs the name username and photo from Gitea on login', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/login/oauth/access_token' => Http::response([
            'access_token' => 'gitea-access-token',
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
});
