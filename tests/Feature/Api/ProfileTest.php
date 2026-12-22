<?php

use App\Models\Board;
use App\Models\GiteaSetting;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;

function provisionProfileBoard($test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create([
        'name' => 'Profile Workspace',
        'owner_id' => $owner->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspace->id,
        'title' => 'Profile Board',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;

    $cardId = $test->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'Profile card',
    ])->assertCreated()->json('card.id');

    $workspaceId = $workspace->id;

    return compact('workspaceId', 'boardId', 'statusId', 'cardId');
}

it('returns a user profile with stats and recent activities', function () {
    $memberRole = Role::factory()->default()->create();
    $owner = User::factory()->create();
    $member = User::factory()->create([
        'name' => 'Daffa Member',
        'email' => 'daffa@example.test',
        'role_id' => $memberRole->id,
    ]);

    ['cardId' => $cardId] = provisionProfileBoard($this, $owner);

    WorkspaceMember::create([
        'workspace_id' => Workspace::query()->firstOrFail()->id,
        'user_id' => $member->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $member->id])
        ->assertCreated();

    $this->withToken(Jwt::sign($member))
        ->postJson("/api/comments/card/{$cardId}", ['content' => 'Saya kerjakan'])
        ->assertCreated();

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/users/{$member->id}/profile")
        ->assertOk()
        ->assertJsonPath('profile.id', $member->id)
        ->assertJsonPath('profile.name', 'Daffa Member')
        ->assertJsonPath('profile.role.name', 'member')
        ->assertJsonPath('stats.assigned', 1)
        ->assertJsonPath('stats.comments', 1)
        ->assertJsonPath('activities.0.action', 'comment_added')
        ->assertJsonPath('activities.0.card.id', $cardId)
        ->assertJsonPath('activities.0.card.title', 'Profile card')
        ->assertJsonPath('activities.0.user.id', $member->id);
});

it('returns 404 for an unknown profile', function () {
    $viewer = User::factory()->create();

    $this->withToken(Jwt::sign($viewer))
        ->getJson('/api/users/cunknownprofile000000000/profile')
        ->assertNotFound();
});

it('syncs profile fields live from Gitea for a linked account', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/users/daffa' => Http::response([
            'login' => 'daffa',
            'full_name' => 'Daffa Gitea',
            'email' => 'daffa@example.test',
            'avatar_url' => 'https://gitea.test/avatar.png',
            'description' => 'Backend engineer',
            'location' => 'Bandung',
            'website' => 'https://daffa.example.test',
            'followers_count' => 12,
            'following_count' => 7,
            'created' => '2024-03-05T10:00:00Z',
            'html_url' => 'https://gitea.test/daffa',
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $member = User::factory()->create([
        'name' => 'Old Name',
        'email' => 'old@example.test',
        'gitea_username' => 'daffa',
    ]);
    $viewer = User::factory()->create();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/users/{$member->id}/profile")
        ->assertOk()
        ->assertJsonPath('profile.name', 'Daffa Gitea')
        ->assertJsonPath('profile.email', 'daffa@example.test')
        ->assertJsonPath('profile.bio', 'Backend engineer')
        ->assertJsonPath('profile.location', 'Bandung')
        ->assertJsonPath('profile.website', 'https://daffa.example.test')
        ->assertJsonPath('profile.followers', 12)
        ->assertJsonPath('profile.following', 7)
        ->assertJsonPath('profile.giteaProfileSynced', true)
        ->assertJsonPath('profile.htmlUrl', 'https://gitea.test/daffa');

    expect($member->refresh()->gitea_joined_at)->not->toBeNull();
    expect($member->followers_count)->toBe(12);

    Http::assertSent(fn (ClientRequest $request): bool => str_contains(
        $request->url(),
        '/api/v1/users/daffa',
    ));
});

it('keeps the local login email when syncing the Gitea profile', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/users/daffa' => Http::response([
            'login' => 'daffa',
            'full_name' => 'Daffa Gitea',
            'email' => '94184+daffa@noreply.gitea.com',
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $member = User::factory()->create([
        'email' => 'member@agsatu.net',
        'gitea_username' => 'daffa',
    ]);
    $viewer = User::factory()->create();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/users/{$member->id}/profile")
        ->assertOk()
        ->assertJsonPath('profile.email', '94184+daffa@noreply.gitea.com');

    expect($member->refresh()->email)->toBe('member@agsatu.net');
});

it('caches gitea profile responses for repeated views', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/users/daffa' => Http::response([
            'login' => 'daffa',
            'full_name' => 'Daffa Cache',
            'followers_count' => 4,
            'following_count' => 2,
        ]),
    ]);

    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'superadmin-gitea-id';
    $setting->gitea_username = 'superadmin';
    $setting->gitea_oauth_access_token = 'superadmin-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();

    $member = User::factory()->create(['gitea_username' => 'daffa']);
    $viewer = User::factory()->create();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/users/{$member->id}/profile")
        ->assertOk()
        ->assertJsonPath('profile.followers', 4);

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/users/{$member->id}/profile")
        ->assertOk()
        ->assertJsonPath('profile.followers', 4);

    Http::assertSentCount(1);
});

it('lets an admin without Gitea connection edit their profile locally', function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => [],
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Lama',
        'email' => 'admin@example.test',
        'role_id' => $adminRole->id,
    ]);

    $this->withToken(Jwt::sign($admin))
        ->patchJson('/api/profile', [
            'name' => 'Admin Baru',
            'email' => 'admin.baru@example.test',
            'bio' => 'Mengelola workspace',
            'location' => 'Jakarta',
            'website' => 'https://admin.example.test',
        ])
        ->assertOk()
        ->assertJsonPath('user.name', 'Admin Baru')
        ->assertJsonPath('user.email', 'admin.baru@example.test')
        ->assertJsonPath('user.bio', 'Mengelola workspace')
        ->assertJsonPath('user.location', 'Jakarta');

    $this->assertDatabaseHas('users', [
        'id' => $admin->id,
        'name' => 'Admin Baru',
        'email' => 'admin.baru@example.test',
        'bio' => 'Mengelola workspace',
        'location' => 'Jakarta',
        'website' => 'https://admin.example.test',
    ]);
});

it('rejects profile edits from a member', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->patchJson('/api/profile', [
            'name' => 'Coba Ubah',
            'email' => 'coba@example.test',
        ])
        ->assertForbidden();
});

it('pushes admin profile edits to Gitea when the account is linked', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/user/settings' => Http::response(['full_name' => 'Admin Gitea Baru']),
        'https://gitea.test/api/v1/admin/users/admin-gitea' => Http::response(['email' => 'baru@example.test']),
        'https://gitea.test/api/v1/users/admin-gitea' => Http::response([
            'login' => 'admin-gitea',
            'full_name' => 'Admin Gitea Baru',
            'email' => 'baru@example.test',
            'description' => 'Bio dari Gitea',
            'location' => 'Surabaya',
            'website' => 'https://gitea.example.test',
            'followers_count' => 3,
            'following_count' => 5,
            'created' => '2023-01-02T08:00:00Z',
        ]),
    ]);

    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => [],
    ]);
    $admin = User::factory()->create([
        'name' => 'Admin Lama',
        'email' => 'lama@example.test',
        'role_id' => $adminRole->id,
        'gitea_username' => 'admin-gitea',
        'gitea_oauth_access_token' => 'admin-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);

    $this->withToken(Jwt::sign($admin))
        ->patchJson('/api/profile', [
            'name' => 'Admin Gitea Baru',
            'email' => 'baru@example.test',
            'bio' => 'Bio dari Gitea',
            'location' => 'Surabaya',
            'website' => 'https://gitea.example.test',
        ])
        ->assertOk()
        ->assertJsonPath('user.name', 'Admin Gitea Baru')
        ->assertJsonPath('user.email', 'baru@example.test')
        ->assertJsonPath('user.bio', 'Bio dari Gitea')
        ->assertJsonPath('user.followers', 3);

    Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'PATCH'
        && $request->url() === 'https://gitea.test/api/v1/user/settings'
        && $request->hasHeader('Authorization', 'Bearer admin-token')
        && $request['description'] === 'Bio dari Gitea'
        && $request['location'] === 'Surabaya');

    Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'PATCH'
        && $request->url() === 'https://gitea.test/api/v1/admin/users/admin-gitea'
        && $request['email'] === 'baru@example.test');
});
