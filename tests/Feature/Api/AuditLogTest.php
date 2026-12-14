<?php

use App\Models\ActivityLog;
use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\Role;
use App\Models\User;
use App\Models\Workspace;
use App\Support\Jwt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Workspace → board → status → card + satu log "card_created".
 *
 * @return array{workspace: Workspace, board: Board, status: BoardStatus, card: Card, log: ActivityLog}
 */
function provisionAuditWorkspace(User $owner, string $name): array
{
    $workspace = Workspace::create([
        'name' => $name,
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => Str::slug($name),
    ]);

    $board = Board::create([
        'title' => "Board {$name}",
        'workspace_id' => $workspace->id,
    ]);

    $status = BoardStatus::create([
        'title' => 'To Do',
        'board_id' => $board->id,
        'position' => 0,
    ]);

    $card = Card::create([
        'title' => "Card {$name}",
        'status_id' => $status->id,
        'position' => 0,
        'created_by_id' => $owner->id,
        'source' => 'manual',
    ]);

    $log = ActivityLog::create([
        'card_id' => $card->id,
        'user_id' => $owner->id,
        'action' => 'card_created',
        'metadata' => ['title' => $card->title],
    ]);

    return compact('workspace', 'board', 'status', 'card', 'log');
}

beforeEach(function () {
    $adminRole = Role::factory()->create([
        'name' => 'admin',
        'permissions' => ['workspaces.manage'],
    ]);

    $this->admin = User::factory()->create([
        'role_id' => $adminRole->id,
        'name' => 'Audit Admin',
        'email' => 'audit-admin@example.test',
    ]);
});

it('requires authentication', function () {
    $this->getJson('/api/audit-log')->assertUnauthorized();
});

it('forbids members', function () {
    $memberRole = Role::factory()->default()->create();
    $member = User::factory()->create(['role_id' => $memberRole->id]);

    $this->withToken(Jwt::sign($member))
        ->getJson('/api/audit-log')
        ->assertForbidden();
});

it('lists activity with card and workspace context', function () {
    ['workspace' => $workspace, 'card' => $card, 'log' => $log] =
        provisionAuditWorkspace($this->admin, 'Repo Alpha');

    $this->withToken(Jwt::sign($this->admin))
        ->getJson('/api/audit-log')
        ->assertOk()
        ->assertJsonCount(1, 'logs')
        ->assertJsonPath('logs.0.id', $log->id)
        ->assertJsonPath('logs.0.action', 'card_created')
        ->assertJsonPath('logs.0.user.name', 'Audit Admin')
        ->assertJsonPath('logs.0.card.id', $card->id)
        ->assertJsonPath('logs.0.card.title', 'Card Repo Alpha')
        ->assertJsonPath('logs.0.card.workspaceId', $workspace->id)
        ->assertJsonPath('logs.0.card.workspaceName', 'Repo Alpha')
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('actions', ['card_created']);
});

it('filters activity by workspace and action', function () {
    ['workspace' => $alpha] = provisionAuditWorkspace($this->admin, 'Repo Alpha');
    ['workspace' => $beta, 'card' => $betaCard] =
        provisionAuditWorkspace($this->admin, 'Repo Beta');

    ActivityLog::create([
        'card_id' => $betaCard->id,
        'user_id' => $this->admin->id,
        'action' => 'comment_added',
    ]);

    $this->withToken(Jwt::sign($this->admin))
        ->getJson("/api/audit-log?workspaceId={$beta->id}&action=comment_added")
        ->assertOk()
        ->assertJsonCount(1, 'logs')
        ->assertJsonPath('logs.0.action', 'comment_added')
        ->assertJsonPath('logs.0.card.workspaceId', $beta->id);

    $this->withToken(Jwt::sign($this->admin))
        ->getJson("/api/audit-log?workspaceId={$alpha->id}")
        ->assertOk()
        ->assertJsonCount(1, 'logs')
        ->assertJsonPath('logs.0.card.workspaceName', 'Repo Alpha');
});

it('filters activity by date range', function () {
    ['log' => $oldLog, 'card' => $card] =
        provisionAuditWorkspace($this->admin, 'Repo Lama');

    DB::table('activity_log')->where('id', $oldLog->id)->update([
        'created_at' => now()->subDays(10),
    ]);

    $recent = ActivityLog::create([
        'card_id' => $card->id,
        'user_id' => $this->admin->id,
        'action' => 'card_updated',
    ]);

    $this->withToken(Jwt::sign($this->admin))
        ->getJson('/api/audit-log?from='.now()->subDay()->toDateString())
        ->assertOk()
        ->assertJsonCount(1, 'logs')
        ->assertJsonPath('logs.0.id', $recent->id);
});

it('paginates activity', function () {
    ['card' => $card] = provisionAuditWorkspace($this->admin, 'Repo Banyak');

    for ($index = 0; $index < 27; $index++) {
        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $this->admin->id,
            'action' => 'card_updated',
        ]);
    }

    $this->withToken(Jwt::sign($this->admin))
        ->getJson('/api/audit-log')
        ->assertOk()
        ->assertJsonCount(25, 'logs')
        ->assertJsonPath('meta.perPage', 25)
        ->assertJsonPath('meta.total', 28)
        ->assertJsonPath('meta.lastPage', 2);
});
