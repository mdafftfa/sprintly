<?php

use App\Models\ActivityLog;
use App\Models\GiteaLink;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

/**
 * Bikin workspace → board → status → card lewat API, mengembalikan ID-nya.
 *
 * @return array{workspaceId: string, boardId: string, statusId: string, cardId: string}
 */
function provisionBoard($test, User $user): array
{
    $test->withToken(Jwt::sign($user));

    $workspace = Workspace::create([
        'name' => 'Team Workspace',
        'description' => 'Workspace untuk test',
        'owner_id' => $user->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $user->id,
        'role' => 'owner',
    ]);

    $workspaceId = $workspace->id;

    $boardId = $test->postJson('/api/boards', [
        'workspaceId' => $workspaceId,
        'title' => 'Sprint 1',
        'color' => '#3b82f6',
    ])->assertCreated()->json('board.id');

    // Board baru otomatis punya 4 status default; pakai kolom pertama (To Do).
    $statusId = $test->getJson("/api/boards/{$boardId}")
        ->assertOk()
        ->json('board.statuses.0.id');

    $cardId = $test->postJson('/api/cards', [
        'statusId' => $statusId,
        'title' => 'First card',
        'priority' => 'high',
    ])->assertCreated()->assertJsonPath('card.position', 0)->json('card.id');

    return compact('workspaceId', 'boardId', 'statusId', 'cardId');
}

beforeEach(function () {
    $this->owner = User::factory()->create(['email' => 'owner@example.com']);
});

it('creates a workspace, board, status and card then returns board detail', function () {
    ['workspaceId' => $workspaceId, 'boardId' => $boardId, 'cardId' => $cardId] = provisionBoard($this, $this->owner);

    $this->getJson("/api/boards/{$boardId}")
        ->assertOk()
        ->assertJsonPath('board.statuses.0.cards.0.id', $cardId)
        ->assertJsonPath('board.statuses.0.cards.0.title', 'First card')
        ->assertJsonPath('board.statuses.0.cards.0._count.comments', 0)
        ->assertJsonPath('board.labels', [])
        ->assertJsonStructure([
            'board' => [
                'id', 'title', 'workspaceId', 'color',
                'statuses' => [['id', 'title', 'position', 'cards']],
                'labels',
            ],
        ]);

    $this->getJson('/api/workspaces')
        ->assertOk()
        ->assertJsonPath('workspaces.0.id', $workspaceId)
        ->assertJsonPath('workspaces.0.role', 'owner')
        ->assertJsonPath('workspaces.0._count.boards', 1)
        ->assertJsonPath('workspaces.0.boards.0._count.statuses', 4);
});

it('moves cards between statuses and records activity', function () {
    ['boardId' => $boardId, 'statusId' => $statusId, 'cardId' => $cardId] = provisionBoard($this, $this->owner);

    $secondListId = $this->getJson("/api/boards/{$boardId}")
        ->assertOk()
        ->assertJsonPath('board.statuses.1.title', 'In Progress')
        ->json('board.statuses.1.id');

    $this->patchJson("/api/cards/{$cardId}", [
        'statusId' => $secondListId,
        'position' => 0,
    ])->assertOk()->assertJsonPath('card.statusId', $secondListId);

    $this->getJson("/api/boards/{$boardId}")
        ->assertJsonPath('board.statuses.1.cards.0.id', $cardId);

    $this->getJson("/api/cards/{$cardId}/activity")
        ->assertOk()
        ->assertJsonPath('logs.0.action', 'card_updated')
        ->assertJsonPath('logs.1.action', 'card_created');

    unset($statusId);
});

it('enforces admin permissions on board updates', function () {
    ['workspaceId' => $workspaceId, 'boardId' => $boardId] = provisionBoard($this, $this->owner);

    $member = User::factory()->create(['email' => 'member@example.com']);

    $membershipId = $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/workspaces/{$workspaceId}/members", ['email' => 'member@example.com'])
        ->assertCreated()
        ->assertJsonPath('member.status', 'pending')
        ->assertJsonPath('member.role', 'member')
        ->json('member.id');

    $this->withToken(Jwt::sign($member))
        ->postJson("/api/workspaces/invites/{$membershipId}/accept")
        ->assertOk()
        ->assertJsonPath('membership.status', 'accepted');

    $this->withToken(Jwt::sign($member))
        ->patchJson("/api/boards/{$boardId}", ['title' => 'Changed'])
        ->assertStatus(403)
        ->assertJson(['error' => 'Admin or owner access required']);

    $admin = User::factory()->create(['email' => 'admin@example.com']);

    $adminMembershipId = $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/workspaces/{$workspaceId}/members", [
            'email' => 'admin@example.com',
            'role' => 'admin',
        ])->assertCreated()
        ->assertJsonPath('member.role', 'admin')
        ->json('member.id');

    $this->withToken(Jwt::sign($admin))
        ->postJson("/api/workspaces/invites/{$adminMembershipId}/accept")
        ->assertOk();

    $this->withToken(Jwt::sign($admin))
        ->patchJson("/api/boards/{$boardId}", ['title' => 'Changed'])
        ->assertOk()
        ->assertJsonPath('board.title', 'Changed');
});

it('rejects renamed workspace role identifiers', function (string $renamedRole) {
    ['workspaceId' => $workspaceId] = provisionBoard($this, $this->owner);
    User::factory()->create(['email' => 'renamed-role@example.com']);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/workspaces/{$workspaceId}/members", [
            'email' => 'renamed-role@example.com',
            'role' => $renamedRole,
        ])
        ->assertStatus(400)
        ->assertJsonPath('error', 'Validation failed')
        ->assertJsonPath('details.0.field', 'role')
        ->assertJsonPath('details.0.message', 'role must be admin or member');
})->with([
    'manager' => 'manager',
    'developer' => 'developer',
]);

it('supports comments, checklist items and labels on a card', function () {
    ['boardId' => $boardId, 'cardId' => $cardId] = provisionBoard($this, $this->owner);

    $commentId = $this->postJson("/api/comments/card/{$cardId}", [
        'content' => 'Looks good',
    ])->assertCreated()->assertJsonPath('comment.user.id', $this->owner->id)->json('comment.id');

    $this->getJson("/api/comments/card/{$cardId}")
        ->assertOk()
        ->assertJsonPath('comments.0.id', $commentId);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", [
        'content' => 'Write tests',
    ])->assertCreated()->assertJsonPath('item.isDone', false)->json('item.id');

    $this->patchJson("/api/cards/{$cardId}/checklist/{$itemId}", ['isDone' => true])
        ->assertOk()
        ->assertJsonPath('item.isDone', true);

    $labelId = $this->postJson('/api/labels', [
        'boardId' => $boardId,
        'name' => 'Bug',
        'color' => '#ef4444',
    ])->assertCreated()->json('label.id');

    $this->postJson("/api/cards/{$cardId}/labels", ['labelId' => $labelId])
        ->assertCreated()
        ->assertJsonPath('result.labelId', $labelId);

    $this->postJson("/api/cards/{$cardId}/labels", ['labelId' => $labelId])
        ->assertStatus(409)
        ->assertJson(['error' => 'Resource already exists']);

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.checklistItems.0.id', $itemId)
        ->assertJsonPath('card.labels.0.label.name', 'Bug')
        ->assertJsonPath('card.comments.0.id', $commentId);

    $this->deleteJson("/api/comments/{$commentId}")->assertNoContent();
    $this->deleteJson("/api/cards/{$cardId}/labels/{$labelId}")->assertNoContent();
    $this->deleteJson("/api/cards/{$cardId}/checklist/{$itemId}")->assertNoContent();
});

it('validates board payloads with the legacy error shape', function () {
    $this->withToken(Jwt::sign($this->owner))->postJson('/api/boards', [
        'workspaceId' => 'not-a-cuid',
        'title' => '',
        'color' => 'blue',
    ])->assertStatus(400)
        ->assertJsonPath('error', 'Validation failed')
        ->assertJsonPath('details.0.field', 'workspaceId');
});

it('rejects cards from members outside the workspace', function () {
    ['cardId' => $cardId] = provisionBoard($this, $this->owner);

    $outsider = User::factory()->create();

    $this->withToken(Jwt::sign($outsider))
        ->getJson("/api/cards/{$cardId}")
        ->assertStatus(403)
        ->assertJson(['error' => 'You are not a member of this workspace']);
});

it('stores gitea push webhooks and statuses them on the board feed', function () {
    ['boardId' => $boardId, 'cardId' => $cardId] = provisionBoard($this, $this->owner);

    GiteaLink::create([
        'card_id' => $cardId,
        'gitea_issue_id' => 7,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'agsatu-app',
        'gitea_issue_title' => 'Fix login',
        'gitea_issue_state' => 'open',
    ]);

    $payload = [
        'ref' => 'refs/heads/main',
        'repository' => ['name' => 'agsatu-app', 'owner' => ['login' => 'agsatu']],
        'pusher' => ['login' => 'alice'],
        'commits' => [[
            'id' => 'abcdef1234567890',
            'message' => 'Fix login bug',
            'author' => ['name' => 'Alice'],
            'url' => 'https://gitea.agsatu.net/agsatu/agsatu-app/commit/abcdef1',
        ]],
    ];

    $this->postJson('/api/gitea/webhook', $payload)
        ->assertOk()
        ->assertJsonPath('processed', 1)
        ->assertJsonPath('cardIds.0', $cardId);

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/gitea/boards/{$boardId}/push-events")
        ->assertOk()
        ->assertJsonPath('events.0.repoOwner', 'agsatu')
        ->assertJsonPath('events.0.branch', 'main')
        ->assertJsonPath('events.0.pusherName', 'alice')
        ->assertJsonPath('events.0.commits.0.id', 'abcdef1');

    expect(ActivityLog::where('card_id', $cardId)->where('action', 'gitea_push')->exists())->toBeTrue();
});

it('requires two characters before searching invitable users', function () {
    ['workspaceId' => $workspaceId] = provisionBoard($this, $this->owner);

    User::factory()->create(['name' => 'Zoe Candidate', 'email' => 'zoe@example.com']);

    $this->getJson("/api/workspaces/{$workspaceId}/members/search?q=z")
        ->assertOk()
        ->assertJsonPath('users', []);

    $this->getJson("/api/workspaces/{$workspaceId}/members/search?q=zoe")
        ->assertOk()
        ->assertJsonPath('users.0.email', 'zoe@example.com');
});
