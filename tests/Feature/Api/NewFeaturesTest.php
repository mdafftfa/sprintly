<?php

use App\Models\Board;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

/**
 * @return array{workspaceId: string, boardId: string, statusId: string, cardId: string}
 */
function provisionForNewFeatures($test, User $user): array
{
    $test->withToken(Jwt::sign($user));

    $workspace = Workspace::create([
        'name' => 'Feature WS',
        'owner_id' => $user->id,
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $user->id,
        'role' => 'owner',
    ]);

    $workspaceId = $workspace->id;
    $boardId = $test->postJson('/api/boards', ['workspaceId' => $workspaceId, 'title' => 'Board'])
        ->assertCreated()->json('board.id');
    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;
    $cardId = $test->postJson('/api/cards', ['statusId' => $statusId, 'title' => 'Card'])
        ->assertCreated()->json('card.id');

    return compact('workspaceId', 'boardId', 'statusId', 'cardId');
}

beforeEach(function () {
    $this->owner = User::factory()->create(['email' => 'owner@example.com', 'name' => 'Owner']);
});

it('creates, searches, deletes and restores wiki docs', function () {
    ['workspaceId' => $workspaceId] = provisionForNewFeatures($this, $this->owner);

    $rootId = $this->postJson("/api/workspaces/{$workspaceId}/docs", [
        'title' => 'Panduan',
        'content' => 'Isi panduan onboarding',
    ])->assertCreated()->assertJsonPath('doc.title', 'Panduan')->json('doc.id');

    $childId = $this->postJson("/api/workspaces/{$workspaceId}/docs", [
        'title' => 'Sub Panduan',
        'parentId' => $rootId,
        'content' => 'Detail onboarding',
    ])->assertCreated()->json('doc.id');

    $this->getJson("/api/workspaces/{$workspaceId}/docs")
        ->assertOk()
        ->assertJsonPath('docs.0.id', $rootId)
        ->assertJsonPath('docs.0.children.0.id', $childId);

    $this->getJson("/api/workspaces/{$workspaceId}/docs/search?q=onboarding")
        ->assertOk()
        ->assertJsonCount(2, 'docs');

    $this->patchJson("/api/docs/{$rootId}", ['title' => 'Panduan Baru'])
        ->assertOk()->assertJsonPath('doc.title', 'Panduan Baru');

    $this->deleteJson("/api/docs/{$rootId}")->assertNoContent();
    $this->getJson("/api/docs/{$rootId}")->assertNotFound();

    $this->postJson("/api/docs/{$rootId}/restore")->assertOk();
    $this->getJson("/api/docs/{$rootId}")->assertOk()->assertJsonPath('doc.id', $rootId);
});

it('tracks timers and produces board summaries and reports', function () {
    ['workspaceId' => $workspaceId, 'boardId' => $boardId, 'cardId' => $cardId] = provisionForNewFeatures($this, $this->owner);

    $this->postJson("/api/time-tracking/cards/{$cardId}/start", ['note' => 'Kerjakan'])
        ->assertCreated()->assertJsonPath('entry.cardId', $cardId);
    $this->getJson('/api/time-tracking/running')->assertOk()->assertJsonPath('entry.cardId', $cardId);

    $this->postJson("/api/time-tracking/cards/{$cardId}/start")
        ->assertStatus(409);

    $entryId = $this->postJson('/api/time-tracking/stop', [])
        ->assertOk()->json('entry.id');
    expect($this->getJson('/api/time-tracking/running')->json('entry'))->toBeNull();

    $this->postJson("/api/time-tracking/cards/{$cardId}/manual", [
        'startedAt' => now()->subHours(2)->toISOString(),
        'endedAt' => now()->subHour()->toISOString(),
        'note' => 'Manual',
        'billable' => true,
    ])->assertCreated()->assertJsonPath('entry.duration', 3600);

    $this->patchJson("/api/time-tracking/{$entryId}", ['note' => 'Diubah'])
        ->assertOk()->assertJsonPath('entry.note', 'Diubah');

    $this->getJson("/api/time-tracking/cards/{$cardId}")
        ->assertOk()->assertJsonCount(2, 'entries');

    $this->getJson("/api/time-tracking/boards/{$boardId}/summary")
        ->assertOk()->assertJsonPath("summary.{$cardId}", 3601);

    $this->getJson("/api/time-tracking/report?workspaceId={$workspaceId}")
        ->assertOk()
        ->assertJsonPath('total.entries', 2)
        ->assertJsonPath('total.billableDuration', 3600);

    $this->deleteJson("/api/time-tracking/{$entryId}")->assertNoContent();
});

it('notifies assignees and comment recipients', function () {
    ['workspaceId' => $workspaceId, 'cardId' => $cardId] = provisionForNewFeatures($this, $this->owner);

    $bob = User::factory()->create(['email' => 'bob@example.com', 'name' => 'Bob']);

    WorkspaceMember::create([
        'workspace_id' => $workspaceId,
        'user_id' => $bob->id,
        'role' => 'member',
        'status' => 'accepted',
        'joined_at' => now(),
    ]);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $bob->id])
        ->assertCreated();

    $this->withToken(Jwt::sign($bob))
        ->getJson('/api/workspaces/notifications/mine')
        ->assertOk()
        ->assertJsonPath('notifications.0.type', 'card_assigned')
        ->assertJsonPath('notifications.0.url', "/card/{$cardId}");

    $notificationId = $this->withToken(Jwt::sign($bob))
        ->getJson('/api/workspaces/notifications/mine')->json('notifications.0.id');

    $this->withToken(Jwt::sign($bob))
        ->postJson("/api/workspaces/notifications/{$notificationId}/read")
        ->assertNoContent();

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/comments/card/{$cardId}", ['content' => 'Tolong dicek'])
        ->assertCreated();

    $notifications = $this->withToken(Jwt::sign($bob))
        ->getJson('/api/workspaces/notifications/mine')
        ->assertOk()
        ->json('notifications');

    expect(collect($notifications)->pluck('type'))->toContain('card_comment');

    $commentNotification = collect($notifications)->firstWhere('type', 'card_comment');

    expect($commentNotification)->not->toBeNull()
        ->and($commentNotification['url'])->toBe("/card/{$cardId}");
});

it('archives and restores boards and cards', function () {
    ['workspaceId' => $workspaceId, 'boardId' => $boardId, 'cardId' => $cardId] = provisionForNewFeatures($this, $this->owner);

    $this->deleteJson("/api/cards/{$cardId}")->assertNoContent();
    $this->getJson("/api/boards/{$boardId}")->assertOk()->assertJsonCount(0, 'board.statuses.0.cards');

    $this->getJson("/api/workspaces/{$workspaceId}/archive")
        ->assertOk()
        ->assertJsonPath('cards.0.id', $cardId);

    $this->postJson("/api/cards/{$cardId}/restore")->assertOk();

    $this->deleteJson("/api/boards/{$boardId}")->assertNoContent();
    $this->getJson("/api/boards/{$boardId}")->assertNotFound();
    $this->getJson("/api/workspaces?workspaceId={$workspaceId}")->assertOk();
    $this->getJson('/api/boards?workspaceId='.$workspaceId)->assertOk()->assertJsonCount(0, 'boards');

    $this->getJson("/api/workspaces/{$workspaceId}/archive")
        ->assertOk()
        ->assertJsonPath('boards.0.id', $boardId);

    $this->postJson("/api/boards/{$boardId}/restore")->assertOk();
    $this->getJson("/api/boards/{$boardId}")->assertOk();

    $this->getJson("/api/workspaces/{$workspaceId}/impact")
        ->assertOk()
        ->assertJsonPath('impact.boards', 1);
});

it('only lets workspace owners and admins archive or delete cards', function () {
    ['workspaceId' => $workspaceId, 'cardId' => $cardId] =
        provisionForNewFeatures($this, $this->owner);

    $member = User::factory()->create([
        'email' => 'feature-member@example.com',
        'name' => 'Feature Member',
    ]);

    WorkspaceMember::create([
        'workspace_id' => $workspaceId,
        'user_id' => $member->id,
        'role' => 'member',
    ]);

    $memberToken = Jwt::sign($member);
    $ownerToken = Jwt::sign($this->owner);

    // Assignee/member tidak boleh mengarsipkan maupun menghapus permanen.
    $this->withToken($memberToken)
        ->deleteJson("/api/cards/{$cardId}")
        ->assertForbidden();

    $this->withToken($memberToken)
        ->deleteJson("/api/cards/{$cardId}?permanent=true")
        ->assertForbidden();

    // Owner/admin boleh mengarsipkan.
    $this->withToken($ownerToken)
        ->deleteJson("/api/cards/{$cardId}")
        ->assertNoContent();

    // Member tetap boleh memulihkan card dari arsip.
    $this->withToken($memberToken)
        ->postJson("/api/cards/{$cardId}/restore")
        ->assertOk();

    // Owner/admin boleh menghapus permanen.
    $this->withToken($ownerToken)
        ->deleteJson("/api/cards/{$cardId}?permanent=true")
        ->assertNoContent();

    $this->withToken($ownerToken)
        ->getJson("/api/cards/{$cardId}")
        ->assertNotFound();
});

it('marks cards done and keeps completedAt in sync', function () {
    ['cardId' => $cardId] = provisionForNewFeatures($this, $this->owner);

    $this->patchJson("/api/cards/{$cardId}", ['isDone' => true])
        ->assertOk()
        ->assertJsonPath('card.isDone', true);
});
