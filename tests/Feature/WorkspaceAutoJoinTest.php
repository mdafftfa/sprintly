<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;

function autoJoinWorkspaceFixture(): array
{
    $memberRole = Role::factory()->default()->create();
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'label' => 'Admin',
        'permissions' => ['workspaces.manage'],
    ]);

    $owner = User::factory()->create(['role_id' => $memberRole->id]);
    $contributor = User::factory()->create(['role_id' => $memberRole->id]);
    $viewer = User::factory()->create(['role_id' => $memberRole->id]);
    $admin = User::factory()->create(['role_id' => $adminRole->id]);

    $workspace = Workspace::create([
        'name' => 'Sprintly',
        'owner_id' => $owner->id,
    ]);

    $board = Board::create([
        'workspace_id' => $workspace->id,
        'title' => 'Sprint Board',
        'color' => '#3b82f6',
    ]);

    $status = BoardStatus::create([
        'board_id' => $board->id,
        'title' => 'To Do',
        'position' => 0,
    ]);

    $card = Card::create([
        'status_id' => $status->id,
        'title' => 'Card aktif',
        'position' => 0,
        'created_by_id' => $owner->id,
        'source' => 'manual',
    ]);

    return [$workspace, $board, $card, $owner, $contributor, $viewer, $admin];
}

it('records a user as workspace member when they contribute a comment', function () {
    [$workspace, , $card, , $contributor] = autoJoinWorkspaceFixture();

    $this->withToken(Jwt::sign($contributor))
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Kontribusi pertama'])
        ->assertCreated();

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $contributor->id,
        'role' => 'member',
        'status' => 'accepted',
    ]);

    // Kontribusi berikutnya tidak menduplikasi keanggotaan.
    $this->withToken(Jwt::sign($contributor))
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Kontribusi kedua'])
        ->assertCreated();

    expect(WorkspaceMember::query()
        ->where('workspace_id', $workspace->id)
        ->where('user_id', $contributor->id)
        ->count())->toBe(1);

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $contributor->id,
    ]);

    $member = WorkspaceMember::query()
        ->where('workspace_id', $workspace->id)
        ->where('user_id', $contributor->id)
        ->firstOrFail();

    expect($member->joined_at)->not->toBeNull();
});

it('does not record read-only users as workspace members', function () {
    [$workspace, $board, $card, , , $viewer] = autoJoinWorkspaceFixture();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/boards?workspaceId={$workspace->id}")
        ->assertOk();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/boards/{$board->id}")
        ->assertOk();

    $this->withToken(Jwt::sign($viewer))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    $this->assertDatabaseMissing('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $viewer->id,
    ]);
});

it('does not record the workspace owner as an explicit member', function () {
    [, , $card, $owner] = autoJoinWorkspaceFixture();

    $this->withToken(Jwt::sign($owner))
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Komentar owner'])
        ->assertCreated();

    $this->assertDatabaseMissing('workspace_members', [
        'user_id' => $owner->id,
    ]);
});

it('records global admins with the admin role when they contribute', function () {
    [$workspace, , $card, , , , $admin] = autoJoinWorkspaceFixture();

    $this->withToken(Jwt::sign($admin))
        ->postJson("/api/comments/card/{$card->id}", ['content' => 'Komentar admin'])
        ->assertCreated();

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $workspace->id,
        'user_id' => $admin->id,
        'role' => 'admin',
        'status' => 'accepted',
    ]);
});
