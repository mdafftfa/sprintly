<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;

/**
 * @return array{member: Role, admin: Role, super_admin: Role}
 */
function deletePermRoles(): array
{
    return [
        'member' => Role::factory()->default()->create(),
        'admin' => Role::factory()->create([
            'name' => 'admin',
            'label' => 'Admin',
            'permissions' => ['workspaces.manage'],
        ]),
        'super_admin' => Role::factory()->create([
            'name' => 'super_admin',
            'label' => 'Super Admin',
            'permissions' => ['*'],
        ]),
    ];
}

/**
 * @return array{workspace: Workspace, board: Board, status: BoardStatus}
 */
function deletePermBoard(User $owner): array
{
    $workspace = Workspace::create(['name' => 'WS', 'owner_id' => $owner->id]);
    $board = Board::create(['title' => 'Board', 'workspace_id' => $workspace->id]);
    $status = BoardStatus::create([
        'board_id' => $board->id,
        'title' => 'To Do',
        'position' => 0,
    ]);

    return compact('workspace', 'board', 'status');
}

function deletePermCard(BoardStatus $status, ?User $creator, int $position = 0): Card
{
    return Card::create([
        'title' => 'Card '.($position + 1),
        'status_id' => $status->id,
        'position' => $position,
        'created_by_id' => $creator?->id,
        'source' => 'manual',
    ]);
}

it('lets the creator member archive and permanently delete their own card', function () {
    $roles = deletePermRoles();
    $creator = User::factory()->create(['role_id' => $roles['member']->id]);
    ['status' => $status] = deletePermBoard($creator);
    $card = deletePermCard($status, $creator);

    $this->withToken(Jwt::sign($creator))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', true);

    $this->withToken(Jwt::sign($creator))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();

    $this->withToken(Jwt::sign($creator))
        ->deleteJson("/api/cards/{$card->id}?permanent=true")
        ->assertNoContent();

    $this->assertDatabaseMissing('cards', ['id' => $card->id]);
});

it('forbids a member who is not the creator from deleting a card', function () {
    $roles = deletePermRoles();
    $creator = User::factory()->create(['role_id' => $roles['member']->id]);
    $other = User::factory()->create(['role_id' => $roles['member']->id]);
    ['status' => $status] = deletePermBoard($creator);
    $card = deletePermCard($status, $creator);

    $this->withToken(Jwt::sign($other))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', false);

    $this->withToken(Jwt::sign($other))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($other))
        ->deleteJson("/api/cards/{$card->id}?permanent=true")
        ->assertForbidden();

    $this->assertDatabaseHas('cards', ['id' => $card->id, 'archived_at' => null]);
});

it('lets an admin delete a member-created card', function () {
    $roles = deletePermRoles();
    $creator = User::factory()->create(['role_id' => $roles['member']->id]);
    $admin = User::factory()->create(['role_id' => $roles['admin']->id]);
    ['status' => $status] = deletePermBoard($creator);
    $card = deletePermCard($status, $creator);

    $this->withToken(Jwt::sign($admin))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', true);

    $this->withToken(Jwt::sign($admin))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();
});

it('restricts admin-created cards to the creator admin and superadmin', function () {
    $roles = deletePermRoles();
    $adminCreator = User::factory()->create(['role_id' => $roles['admin']->id]);
    $otherAdmin = User::factory()->create(['role_id' => $roles['admin']->id]);
    $superAdmin = User::factory()->create(['role_id' => $roles['super_admin']->id]);
    ['status' => $status] = deletePermBoard($adminCreator);
    $card = deletePermCard($status, $adminCreator);

    $this->withToken(Jwt::sign($otherAdmin))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', false);

    $this->withToken(Jwt::sign($otherAdmin))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($otherAdmin))
        ->deleteJson("/api/cards/{$card->id}?permanent=true")
        ->assertForbidden();

    $this->withToken(Jwt::sign($superAdmin))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', true);

    $this->withToken(Jwt::sign($superAdmin))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();

    $this->withToken(Jwt::sign($adminCreator))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', true);

    $this->withToken(Jwt::sign($adminCreator))
        ->deleteJson("/api/cards/{$card->id}?permanent=true")
        ->assertNoContent();

    $this->assertDatabaseMissing('cards', ['id' => $card->id]);
});

it('restricts superadmin-created cards to that superadmin creator', function () {
    $roles = deletePermRoles();
    $superCreator = User::factory()->create(['role_id' => $roles['super_admin']->id]);
    $otherSuper = User::factory()->create(['role_id' => $roles['super_admin']->id]);
    $admin = User::factory()->create(['role_id' => $roles['admin']->id]);
    ['status' => $status] = deletePermBoard($superCreator);
    $card = deletePermCard($status, $superCreator);

    $this->withToken(Jwt::sign($otherSuper))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', false);

    $this->withToken(Jwt::sign($otherSuper))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($admin))
        ->deleteJson("/api/cards/{$card->id}?permanent=true")
        ->assertForbidden();

    $this->withToken(Jwt::sign($superCreator))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk()
        ->assertJsonPath('canDelete', true);

    $this->withToken(Jwt::sign($superCreator))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();
});

it('lets admin and superadmin delete cards without a creator', function () {
    $roles = deletePermRoles();
    $member = User::factory()->create(['role_id' => $roles['member']->id]);
    $admin = User::factory()->create(['role_id' => $roles['admin']->id]);
    $superAdmin = User::factory()->create(['role_id' => $roles['super_admin']->id]);
    ['status' => $status] = deletePermBoard($member);
    $first = deletePermCard($status, null, 0);
    $second = deletePermCard($status, null, 1);

    $this->withToken(Jwt::sign($member))
        ->deleteJson("/api/cards/{$first->id}")
        ->assertForbidden();

    $this->withToken(Jwt::sign($admin))
        ->deleteJson("/api/cards/{$first->id}")
        ->assertNoContent();

    $this->withToken(Jwt::sign($superAdmin))
        ->deleteJson("/api/cards/{$second->id}")
        ->assertNoContent();
});

it('returns canDelete per card in the archive list', function () {
    $roles = deletePermRoles();
    $creator = User::factory()->create(['role_id' => $roles['member']->id]);
    $other = User::factory()->create(['role_id' => $roles['member']->id]);
    ['workspace' => $workspace, 'status' => $status] = deletePermBoard($creator);
    $card = deletePermCard($status, $creator);

    $this->withToken(Jwt::sign($creator))
        ->deleteJson("/api/cards/{$card->id}")
        ->assertNoContent();

    $this->withToken(Jwt::sign($creator))
        ->getJson("/api/workspaces/{$workspace->id}/archive")
        ->assertOk()
        ->assertJsonPath('cards.0.id', $card->id)
        ->assertJsonPath('cards.0.canDelete', true);

    $this->withToken(Jwt::sign($other))
        ->getJson("/api/workspaces/{$workspace->id}/archive")
        ->assertOk()
        ->assertJsonPath('cards.0.id', $card->id)
        ->assertJsonPath('cards.0.canDelete', false);
});
