<?php

use App\Mail\PasswordResetMail;
use App\Models\User;
use App\Support\Jwt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

it('registers a new user and returns a jwt token', function () {
    $response = $this->postJson('/api/auth/register', [
        'name' => 'New Person',
        'email' => 'New@Example.com',
        'password' => 'secret123',
    ]);

    $response->assertCreated()
        ->assertJsonPath('user.email', 'new@example.com')
        ->assertJsonStructure([
            'user' => ['id', 'name', 'email', 'avatarUrl', 'giteaUsername', 'createdAt'],
            'token',
        ]);

    expect($response->json('user.id'))->toMatch('/^c[a-z0-9]{24}$/');
});

it('rejects duplicate email on registration', function () {
    User::factory()->create(['email' => 'taken@example.com']);

    $this->postJson('/api/auth/register', [
        'name' => 'Another Person',
        'email' => 'taken@example.com',
        'password' => 'secret123',
    ])->assertStatus(409)->assertJson(['error' => 'Email already registered']);
});

it('logs in and fetches the current user', function () {
    $user = User::factory()->create([
        'email' => 'alice@agsatu.net',
        'password_hash' => Hash::make('password123'),
    ]);

    $login = $this->postJson('/api/auth/login', [
        'email' => 'alice@agsatu.net',
        'password' => 'password123',
    ]);

    $login->assertOk()->assertJsonStructure(['user', 'token']);

    $this->withToken($login->json('token'))
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('user.id', $user->id)
        ->assertJsonPath('user.email', 'alice@agsatu.net');
});

it('extends the token lifetime to 30 days when remember is checked', function () {
    config([
        'taskmanager.jwt.expires_in' => '7d',
        'taskmanager.jwt.remember_days' => 30,
    ]);

    User::factory()->create([
        'email' => 'remember@example.com',
        'password_hash' => Hash::make('secret123'),
    ]);

    $short = (string) $this->postJson('/api/auth/login', [
        'email' => 'remember@example.com',
        'password' => 'secret123',
    ])->assertOk()->json('token');

    $long = (string) $this->postJson('/api/auth/login', [
        'email' => 'remember@example.com',
        'password' => 'secret123',
        'remember' => true,
    ])->assertOk()->json('token');

    $shortPayload = Jwt::decode($short) ?? [];
    $longPayload = Jwt::decode($long) ?? [];

    expect(($shortPayload['exp'] ?? 0) - ($shortPayload['iat'] ?? 0))->toBe(7 * 86400)
        ->and(($longPayload['exp'] ?? 0) - ($longPayload['iat'] ?? 0))->toBe(30 * 86400);
});

it('reports a valid Gitea OAuth token as connected without exposing it', function () {
    $user = User::factory()->create([
        'gitea_oauth_access_token' => 'oauth-access-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('user.hasGiteaPat', false)
        ->assertJsonPath('user.hasGiteaAccess', true)
        ->assertJsonMissingPath('user.gitea_oauth_access_token');
});

it('reports an expired Gitea OAuth token without refresh credentials as disconnected', function () {
    $user = User::factory()->create([
        'gitea_oauth_access_token' => 'expired-oauth-access-token',
        'gitea_oauth_expires_at' => now()->subMinute(),
    ]);

    $this->withToken(Jwt::sign($user))
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('user.hasGiteaAccess', false);
});

it('removes OAuth credentials when disconnecting Gitea', function () {
    $user = User::factory()->create([
        'gitea_username' => 'gitea-user',
        'gitea_oauth_id' => 'gitea-42',
        'gitea_oauth_access_token' => 'oauth-access-token',
        'gitea_oauth_refresh_token' => 'oauth-refresh-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);

    $this->withToken(Jwt::sign($user))
        ->deleteJson('/api/auth/gitea')
        ->assertOk()
        ->assertJsonPath('user.hasGiteaPat', false)
        ->assertJsonPath('user.hasGiteaAccess', false);

    expect([
        $user->refresh()->gitea_username,
        $user->gitea_oauth_access_token,
        $user->gitea_oauth_refresh_token,
        $user->gitea_oauth_expires_at,
        $user->gitea_oauth_id,
    ])->toBe([null, null, null, null, 'gitea-42']);
});

it('rejects invalid credentials', function () {
    User::factory()->create([
        'email' => 'bob@agsatu.net',
        'password_hash' => Hash::make('password123'),
    ]);

    $this->postJson('/api/auth/login', [
        'email' => 'bob@agsatu.net',
        'password' => 'wrong-password',
    ])->assertStatus(401)->assertJson(['error' => 'Invalid email or password']);
});

it('explains that gitea-only accounts have no password', function () {
    User::factory()->create([
        'email' => 'gitea@example.com',
        'password_hash' => null,
    ]);

    $response = $this->postJson('/api/auth/login', [
        'email' => 'gitea@example.com',
        'password' => 'anything',
    ]);

    $response->assertStatus(401);
    expect($response->json('error'))->toContain('Gitea');
});

it('handles the configured Gitea OAuth callback URL', function () {
    config(['taskmanager.frontend_url' => 'https://sprintly.example.com']);

    $this->get('/api/gitea/callback')
        ->assertRedirect('https://sprintly.example.com/auth/gitea/callback?error=missing_code');
});

it('does not expose endpoints to change or remove a profile photo', function () {
    $this->postJson('/api/auth/avatar')->assertNotFound();
    $this->deleteJson('/api/auth/avatar')->assertNotFound();
});

it('requires a bearer token for protected endpoints', function () {
    $this->getJson('/api/auth/me')
        ->assertStatus(401)
        ->assertJson(['error' => 'Missing or invalid authorization header']);

    $this->withToken('not-a-real-token')
        ->getJson('/api/auth/me')
        ->assertStatus(401)
        ->assertJson(['error' => 'Invalid or expired token']);
});

it('returns validation errors in the legacy format', function () {
    $this->postJson('/api/auth/register', [
        'name' => 'x',
        'email' => 'not-an-email',
        'password' => '123',
    ])->assertStatus(400)
        ->assertJsonPath('error', 'Validation failed')
        ->assertJsonStructure(['details' => [['field', 'message']]]);
});

it('sends a reset link and resets the password with a valid token', function () {
    Mail::fake();

    $user = User::factory()->create(['email' => 'reset@example.com']);

    $this->postJson('/api/auth/forgot-password', ['email' => 'reset@example.com'])->assertOk();

    Mail::assertSent(PasswordResetMail::class);

    $rawToken = str_repeat('a', 64);

    $user->update([
        'password_reset_token' => hash('sha256', $rawToken),
        'password_reset_expires' => now()->addHour(),
    ]);

    $this->postJson('/api/auth/reset-password', [
        'token' => $rawToken,
        'password' => 'newpassword',
    ])->assertOk();

    expect(Hash::check('newpassword', $user->refresh()->password_hash))->toBeTrue();
});

it('keeps forgot password response generic for unknown emails', function () {
    Mail::fake();

    $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.com'])
        ->assertOk()
        ->assertJsonPath('message', 'Kalau email tersebut terdaftar, link reset password sudah dikirim.');

    Mail::assertNothingSent();
});

it('blocks registration and password login when disabled', function () {
    config([
        'taskmanager.allow_registration' => false,
        'taskmanager.allow_password_login' => false,
    ]);

    $this->postJson('/api/auth/register', [
        'name' => 'Blocked Person',
        'email' => 'blocked@example.com',
        'password' => 'password123',
    ])->assertStatus(403);

    $this->postJson('/api/auth/login', [
        'email' => 'blocked@example.com',
        'password' => 'password123',
    ])->assertStatus(403);

    $this->postJson('/api/auth/forgot-password', ['email' => 'blocked@example.com'])
        ->assertStatus(403);
});
