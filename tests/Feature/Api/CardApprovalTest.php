<?php

use App\Models\Board;
use App\Models\Card;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

/**
 * @return array{workspaceId: string, boardId: string, cardId: string, statuses: array<string, string>, owner: User}
 */
function provisionApprovalCard($test, User $owner): array
{
    $test->withToken(Jwt::sign($owner));

    $workspace = Workspace::create(['name' => 'Approval WS', 'owner_id' => $owner->id]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $owner->id,
        'role' => 'owner',
    ]);

    $boardId = $test->postJson('/api/boards', ['workspaceId' => $workspace->id, 'title' => 'Board'])
        ->assertCreated()->json('board.id');

    /** @var array<string, string> $statuses */
    $statuses = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->pluck('id', 'title')->all();

    $cardId = $test->postJson('/api/cards', ['statusId' => $statuses['To Do'], 'title' => 'Fitur'])
        ->assertCreated()->json('card.id');

    $itemId = $test->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Checklist fitur'])
        ->assertCreated()->json('item.id');
    $test->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();
    $test->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
        'message' => 'feat: fitur',
        'author' => 'Owner',
        'branch' => 'main',
    ])->assertCreated();

    return [
        'workspaceId' => $workspace->id,
        'boardId' => $boardId,
        'cardId' => $cardId,
        'statuses' => $statuses,
        'owner' => $owner,
    ];
}

function makeApprovalMember(string $workspaceId, string $cardId, $test, string $name, string $email): User
{
    $member = User::factory()->create(['name' => $name, 'email' => $email]);
    WorkspaceMember::create([
        'workspace_id' => $workspaceId,
        'user_id' => $member->id,
        'role' => 'member',
    ]);

    // Hanya pembuat card yang boleh menambah assignee, jadi assignee ditambahkan
    // memakai token pembuat card, bukan oleh member itu sendiri.
    $creator = Card::query()->findOrFail($cardId)->creator()->first();
    $test->withToken(Jwt::sign($creator ?? $member))
        ->postJson("/api/cards/{$cardId}/assignees", ['userId' => $member->id])
        ->assertCreated();

    $test->withToken(Jwt::sign($member));

    return $member;
}

beforeEach(function () {
    $this->owner = User::factory()->create(['email' => 'approval-owner@example.com', 'name' => 'Owner']);
});

it('assigns the card creator so they can vote', function () {
    ['cardId' => $cardId] = provisionApprovalCard($this, $this->owner);

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.assignees.0.userId', $this->owner->id);

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}/approvals")
        ->assertOk()
        ->assertJsonPath('approval.total', 1)
        ->assertJsonPath('approval.canVote', true);
});

it('keeps is_done and completed_at in sync with the Done status', function () {
    ['cardId' => $cardId, 'statuses' => $statuses] = provisionApprovalCard($this, $this->owner);

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Done']])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.isDone', true)
        ->assertJsonPath('card.completedAt', fn ($value): bool => $value !== null);

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.isDone', false)
        ->assertJsonPath('card.completedAt', null);
});

it('lets only assigned members vote and records their approval', function () {
    ['workspaceId' => $workspaceId, 'cardId' => $cardId] = provisionApprovalCard($this, $this->owner);

    $member = makeApprovalMember($workspaceId, $cardId, $this, 'Member A', 'member-a@example.com');

    $this->withToken(Jwt::sign($this->owner))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk()
        ->assertJsonPath('approval.approved', 1)
        ->assertJsonPath('approval.myVote', 'approve');

    $this->withToken(Jwt::sign($member))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk()
        ->assertJsonPath('approval.approved', 2)
        ->assertJsonPath('approval.myVote', 'approve')
        ->assertJsonPath('approval.allApproved', true);

    $outsider = User::factory()->create(['email' => 'outsider@example.com']);
    WorkspaceMember::create([
        'workspace_id' => $workspaceId,
        'user_id' => $outsider->id,
        'role' => 'member',
    ]);

    $this->withToken(Jwt::sign($outsider))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertStatus(422);
});

it('returns the card to In Progress when an assignee rejects', function () {
    ['cardId' => $cardId, 'statuses' => $statuses, 'workspaceId' => $workspaceId] =
        provisionApprovalCard($this, $this->owner);

    $member = makeApprovalMember($workspaceId, $cardId, $this, 'Member A', 'member-a@example.com');

    // Pindahkan card ke Review / Testing.
    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();

    $this->withToken(Jwt::sign($member))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'reject', 'note' => 'Belum sesuai'])
        ->assertOk()
        ->assertJsonPath('statusId', $statuses['In Progress']);

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.status.title', 'In Progress');
});

it('allows Done once every assignee approves', function () {
    ['cardId' => $cardId, 'statuses' => $statuses, 'workspaceId' => $workspaceId] =
        provisionApprovalCard($this, $this->owner);

    $memberA = makeApprovalMember($workspaceId, $cardId, $this, 'Member A', 'member-a@example.com');
    $memberB = makeApprovalMember($workspaceId, $cardId, $this, 'Member B', 'member-b@example.com');

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();

    foreach ([$this->owner, $memberA, $memberB] as $voter) {
        $this->withToken(Jwt::sign($voter))
            ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
            ->assertOk();
    }

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Done']])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.status.title', 'Done');
});

it('blocks Done while an assignee has not approved', function () {
    ['cardId' => $cardId, 'statuses' => $statuses, 'workspaceId' => $workspaceId] =
        provisionApprovalCard($this, $this->owner);

    $memberA = makeApprovalMember($workspaceId, $cardId, $this, 'Member A', 'member-a@example.com');
    makeApprovalMember($workspaceId, $cardId, $this, 'Member B', 'member-b@example.com');

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();

    $this->withToken(Jwt::sign($memberA))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk();

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Done']])
        ->assertStatus(422);
});

it('resets assignee approvals when the card leaves Review', function () {
    ['cardId' => $cardId, 'statuses' => $statuses, 'workspaceId' => $workspaceId] =
        provisionApprovalCard($this, $this->owner);

    $member = makeApprovalMember($workspaceId, $cardId, $this, 'Member A', 'member-a@example.com');

    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])
        ->assertOk();

    $this->withToken(Jwt::sign($member))
        ->postJson("/api/cards/{$cardId}/approvals", ['vote' => 'approve'])
        ->assertOk()
        ->assertJsonPath('approval.approved', 1);

    // Keluar dari Review / Testing → In Progress.
    $this->withToken(Jwt::sign($this->owner))
        ->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])
        ->assertOk();

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/cards/{$cardId}/approvals")
        ->assertOk()
        ->assertJsonPath('approval.approved', 0)
        ->assertJsonPath('approval.myVote', null);
});
