<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\ChecklistItem;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;

/**
 * @return array{workspace: Workspace, board: Board, card: Card}
 */
function provisionRoleFixture(User $owner): array
{
    $workspace = Workspace::create(['name' => 'WS', 'owner_id' => $owner->id]);
    $board = Board::create(['title' => 'Board', 'workspace_id' => $workspace->id]);
    $status = BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $board->id,
        'position' => 0,
    ]);
    $card = Card::create([
        'title' => 'Card',
        'status_id' => $status->id,
        'position' => 0,
        'created_by_id' => $owner->id,
    ]);

    ChecklistItem::create([
        'card_id' => $card->id,
        'content' => 'Checklist awal',
        'position' => 0,
    ]);

    return compact('workspace', 'board', 'card');
}

function makeGlobalAdmin(): User
{
    $role = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => ['workspaces.manage'],
    ]);

    return User::factory()->create(['role_id' => $role->id]);
}

it('lets the workspace owner archive a board', function () {
    $owner = User::factory()->create();
    ['board' => $board] = provisionRoleFixture($owner);

    $this->withToken(Jwt::sign($owner))
        ->deleteJson("/api/boards/{$board->id}")
        ->assertNoContent();
});

it('forbids a non-member (plain user) from archiving a board', function () {
    ['board' => $board] = provisionRoleFixture(User::factory()->create());
    $stranger = User::factory()->create();

    $this->withToken(Jwt::sign($stranger))
        ->deleteJson("/api/boards/{$board->id}")
        ->assertForbidden();
});

it('lets a global admin archive any workspace board', function () {
    ['board' => $board] = provisionRoleFixture(User::factory()->create());
    $admin = makeGlobalAdmin();

    $this->withToken(Jwt::sign($admin))
        ->deleteJson("/api/boards/{$board->id}")
        ->assertNoContent();
});

it('forbids a plain member from deleting a card but allows the owner', function () {
    $owner = User::factory()->create();
    ['card' => $card] = provisionRoleFixture($owner);
    $stranger = User::factory()->create();

    $this->withToken(Jwt::sign($stranger))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($owner))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();
});

it('still lets a plain member work on cards (move status) in an open workspace', function () {
    $owner = User::factory()->create();
    ['card' => $card, 'board' => $board] = provisionRoleFixture($owner);
    $member = User::factory()->create();

    $progress = BoardStatus::create([
        'title' => 'In Progress',
        'board_id' => $board->id,
        'position' => 1,
    ]);

    $this->withToken(Jwt::sign($member))
        ->patchJson("/api/cards/{$card->id}", ['statusId' => $progress->id])
        ->assertOk();
});

it('flags board label management only for owner and admin', function () {
    $owner = User::factory()->create();
    ['board' => $board] = provisionRoleFixture($owner);
    $member = User::factory()->create();

    $this->withToken(Jwt::sign($member))
        ->getJson("/api/boards/{$board->id}")
        ->assertOk()
        ->assertJsonPath('canManageLabels', false);

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/boards/{$board->id}")
        ->assertOk()
        ->assertJsonPath('canManageLabels', true);

    $this->withToken(Jwt::sign(makeGlobalAdmin()))
        ->getJson("/api/boards/{$board->id}")
        ->assertOk()
        ->assertJsonPath('canManageLabels', true);
});

it('forbids a plain member from creating a label but allows owner and admin', function () {
    $owner = User::factory()->create();
    ['board' => $board] = provisionRoleFixture($owner);

    $payload = ['boardId' => $board->id, 'name' => 'Bug', 'color' => '#ef4444'];

    $this->withToken(Jwt::sign(User::factory()->create()))
        ->postJson('/api/labels', $payload)
        ->assertForbidden();

    $this->withToken(Jwt::sign($owner))
        ->postJson('/api/labels', $payload)
        ->assertCreated()
        ->assertJsonPath('label.name', 'Bug');

    $this->withToken(Jwt::sign(makeGlobalAdmin()))
        ->postJson('/api/labels', ['name' => 'Feature'] + $payload)
        ->assertCreated()
        ->assertJsonPath('label.name', 'Feature');
});
