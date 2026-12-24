<?php

use App\Models\Board;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Support\Jwt;
use Illuminate\Support\Facades\Http;

/**
 * @return array{workspaceId: string, boardId: string, cardId: string, statuses: array<string, string>}
 */
function provisionChecklistLinkBoard($test, User $user): array
{
    $test->withToken(Jwt::sign($user));

    $workspace = Workspace::create(['name' => 'Link WS', 'owner_id' => $user->id]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $user->id,
        'role' => 'owner',
    ]);

    $workspaceId = $workspace->id;
    $boardId = $test->postJson('/api/boards', ['workspaceId' => $workspaceId, 'title' => 'Board'])
        ->assertCreated()->json('board.id');

    /** @var array<string, string> $statuses */
    $statuses = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->pluck('id', 'title')->all();

    $cardId = $test->postJson('/api/cards', ['statusId' => $statuses['To Do'], 'title' => 'Card'])
        ->assertCreated()->json('card.id');

    return compact('workspaceId', 'boardId', 'cardId', 'statuses');
}

beforeEach(function () {
    $this->owner = User::factory()->create(['email' => 'link-owner@example.com', 'name' => 'Link Owner']);
});

it('links a checklist item to a Gitea commit, marks it done, and unlinks', function () {
    ['cardId' => $cardId, 'statuses' => $statuses] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Implement login'])
        ->assertCreated()->json('item.id');

    $this->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])->assertOk();

    $this->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
        'message' => 'feat: implement login',
        'author' => 'Owner',
        'url' => 'https://gitea.test/agsatu/sprintly/commit/abc1234def567890',
        'branch' => 'master',
    ])
        ->assertCreated()
        ->assertJsonPath('ref.refKey', 'abc1234def567890')
        ->assertJsonPath('ref.branch', 'master');

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonPath('card.checklistItems.0.isDone', true)
        ->assertJsonPath('card.checklistItems.0.refs.0.refKey', 'abc1234def567890')
        ->assertJsonPath('card.checklistItems.0.refs.0.branch', 'master');

    $refId = $this->getJson("/api/cards/{$cardId}")->json('card.checklistItems.0.refs.0.id');

    $this->deleteJson("/api/cards/{$cardId}/checklist/{$itemId}/refs/{$refId}")
        ->assertNoContent();

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonCount(0, 'card.checklistItems.0.refs')
        ->assertJsonPath('card.checklistItems.0.isDone', false);
});

it('rejects linking a commit to a checklist item of another card', function () {
    ['cardId' => $cardId, 'boardId' => $boardId] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Item A'])
        ->assertCreated()->json('item.id');

    $statusId = Board::query()->findOrFail($boardId)
        ->statuses()->orderBy('position')->firstOrFail()->id;
    $otherCardId = $this->postJson('/api/cards', ['statusId' => $statusId, 'title' => 'Other'])
        ->assertCreated()->json('card.id');

    $this->postJson("/api/cards/{$otherCardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
    ])->assertNotFound();
});

it('allows a checklist item to be linked to more than one commit', function () {
    ['cardId' => $cardId, 'statuses' => $statuses] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Multi commit'])
        ->assertCreated()->json('item.id');

    $this->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])->assertOk();

    foreach (['abc1234def567890', 'def5678abc901234'] as $sha) {
        $this->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
            'sha' => $sha,
            'message' => "commit {$sha}",
            'branch' => 'master',
        ])->assertCreated();
    }

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonCount(2, 'card.checklistItems.0.refs')
        ->assertJsonPath('card.checklistItems.0.isDone', true);

    $refs = $this->getJson("/api/cards/{$cardId}")->json('card.checklistItems.0.refs');

    $this->deleteJson("/api/cards/{$cardId}/checklist/{$itemId}/refs/{$refs[0]['id']}")
        ->assertNoContent();

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonCount(1, 'card.checklistItems.0.refs')
        ->assertJsonPath('card.checklistItems.0.isDone', true);

    $this->deleteJson("/api/cards/{$cardId}/checklist/{$itemId}/refs/{$refs[1]['id']}")
        ->assertNoContent();

    $this->getJson("/api/cards/{$cardId}")
        ->assertOk()
        ->assertJsonCount(0, 'card.checklistItems.0.refs')
        ->assertJsonPath('card.checklistItems.0.isDone', false);
});

it('rejects linking a commit before the card is In Progress', function () {
    ['cardId' => $cardId] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Belum dikerjakan'])
        ->assertCreated()->json('item.id');

    $this->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
    ])
        ->assertStatus(422)
        ->assertJsonPath(
            'error',
            fn (string $error): bool => str_contains($error, 'status In Progress'),
        );
});

it('rejects unlinking a commit when the card is no longer In Progress', function () {
    ['cardId' => $cardId, 'statuses' => $statuses] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Implementasi'])
        ->assertCreated()->json('item.id');

    $this->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])->assertOk();

    $this->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
        'message' => 'feat: implementasi',
        'branch' => 'master',
    ])->assertCreated();

    $refId = $this->getJson("/api/cards/{$cardId}")->json('card.checklistItems.0.refs.0.id');

    $this->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['Review / Testing']])->assertOk();

    $this->deleteJson("/api/cards/{$cardId}/checklist/{$itemId}/refs/{$refId}")
        ->assertStatus(422);
});

it('rejects manually toggling checklist completion without a commit link', function () {
    ['cardId' => $cardId, 'statuses' => $statuses] = provisionChecklistLinkBoard($this, $this->owner);

    $itemId = $this->postJson("/api/cards/{$cardId}/checklist", ['content' => 'Manual'])
        ->assertCreated()->json('item.id');

    $this->patchJson("/api/cards/{$cardId}/checklist/{$itemId}", ['isDone' => true])
        ->assertStatus(422);

    $this->patchJson("/api/cards/{$cardId}", ['statusId' => $statuses['In Progress']])->assertOk();

    $this->postJson("/api/cards/{$cardId}/checklist/{$itemId}/refs", [
        'sha' => 'abc1234def567890',
        'message' => 'feat: manual',
        'branch' => 'master',
    ])->assertCreated();

    $this->patchJson("/api/cards/{$cardId}/checklist/{$itemId}", ['isDone' => false])
        ->assertStatus(422);
});

it('uses the repository default branch when listing board commits', function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);

    Http::preventStrayRequests();
    Http::fake([
        'https://gitea.test/api/v1/repos/agsatu/sprintly/commits*' => Http::response([
            [
                'sha' => 'sha-master-1',
                'commit' => [
                    'message' => "feat: first commit\n\nbody",
                    'author' => ['name' => 'Owner', 'date' => '2026-12-14T10:00:00Z'],
                ],
                'html_url' => 'https://gitea.test/agsatu/sprintly/commit/sha-master-1',
            ],
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly' => Http::response([
            'name' => 'sprintly',
            'default_branch' => 'master',
        ]),
    ]);

    $user = User::factory()->create([
        'gitea_oauth_access_token' => 'owner-gitea-token',
        'gitea_oauth_expires_at' => now()->addHour(),
    ]);

    $workspace = Workspace::create([
        'name' => 'Repo WS',
        'owner_id' => $user->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);
    WorkspaceMember::create([
        'workspace_id' => $workspace->id,
        'user_id' => $user->id,
        'role' => 'owner',
    ]);

    $this->withToken(Jwt::sign($user));
    $boardId = $this->postJson('/api/boards', ['workspaceId' => $workspace->id, 'title' => 'Board'])
        ->assertCreated()->json('board.id');

    $this->getJson("/api/gitea/boards/{$boardId}/commits")
        ->assertOk()
        ->assertJsonPath('branch', 'master')
        ->assertJsonPath('commits.0.sha', 'sha-master-1')
        ->assertJsonPath('commits.0.branch', 'master');

    Http::assertSent(fn ($request): bool => str_contains($request->url(), '/commits')
        && str_contains($request->url(), 'sha=master'));
});
