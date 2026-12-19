<?php

use App\Models\Board;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardReviewState;
use App\Models\GiteaLink;
use App\Models\GiteaSetting;
use App\Models\User;
use App\Models\Workspace;
use App\Services\GiteaReviewService;
use App\Support\Jwt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * @return array{workspace: Workspace, board: Board, statuses: array<string, BoardStatus>, card: Card}
 */
function makeReviewBoard(?User $owner = null): array
{
    $owner ??= User::factory()->create();

    $workspace = Workspace::create([
        'name' => 'Repo Review',
        'owner_id' => $owner->id,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
    ]);

    $board = Board::create([
        'title' => 'Sprint 1 - sprintly',
        'workspace_id' => $workspace->id,
    ]);

    $statuses = [];
    foreach (['To Do', 'In Progress', 'Review / Testing', 'Done'] as $position => $title) {
        $statuses[$title] = BoardStatus::create([
            'title' => $title,
            'board_id' => $board->id,
            'position' => $position,
        ]);
    }

    $card = Card::create([
        'title' => 'Fitur review',
        'status_id' => $statuses['Review / Testing']->id,
        'position' => 0,
        'created_by_id' => $owner->id,
        'source' => 'manual',
    ]);

    GiteaLink::create([
        'card_id' => $card->id,
        'gitea_issue_id' => 42,
        'gitea_repo_owner' => 'agsatu',
        'gitea_repo_name' => 'sprintly',
        'gitea_issue_title' => 'Fitur review',
        'gitea_issue_state' => 'open',
    ]);

    return compact('workspace', 'board', 'statuses', 'card', 'owner');
}

function fakeSharedGitea(): void
{
    $setting = new GiteaSetting;
    $setting->id = 1;
    $setting->gitea_oauth_id = 'shared-id';
    $setting->gitea_username = 'shared';
    $setting->gitea_oauth_access_token = 'shared-token';
    $setting->gitea_oauth_expires_at = now()->addHour();
    $setting->save();
}

/**
 * @param  array<int, array<string, mixed>>  $statuses
 * @param  array<int, array<string, mixed>>  $reviews
 */
function fakePullRequest(array $statuses, array $reviews, ?string $sha = 'sha-42'): void
{
    Http::fake([
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls/42' => Http::response([
            'number' => 42,
            'head' => ['sha' => $sha],
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/commits/*/statuses' => Http::response($statuses),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls/42/reviews' => Http::response($reviews),
    ]);
}

beforeEach(function () {
    config(['taskmanager.gitea.base_url' => 'https://gitea.test']);
    Http::preventStrayRequests();
    fakeSharedGitea();
});

it('returns the card to In Progress when CI fails', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'failure', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    $state = app(GiteaReviewService::class)->syncCard($card);

    expect($state?->verdict)->toBe('failed')
        ->and($card->refresh()->status_id)->toBe($statuses['In Progress']->id)
        ->and(DB::table('activity_log')->where('card_id', $card->id)->where('action', 'review_failed')->exists())->toBeTrue();
});

it('returns the card to In Progress when a reviewer requests changes', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'success', 'updated_at' => '2026-12-14T10:00:00Z']],
        [['user' => ['login' => 'reviewer'], 'state' => 'REQUEST_CHANGES', 'submitted_at' => '2026-12-14T10:01:00Z']],
    );

    $state = app(GiteaReviewService::class)->syncCard($card);

    expect($state?->verdict)->toBe('failed')
        ->and($state?->change_requests)->toBe(1)
        ->and($card->refresh()->status_id)->toBe($statuses['In Progress']->id);
});

it('moves the card to Done only when checks pass and all reviewers approve', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'success', 'updated_at' => '2026-12-14T10:00:00Z']],
        [
            ['user' => ['login' => 'rev-a'], 'state' => 'APPROVED', 'submitted_at' => '2026-12-14T10:01:00Z'],
            ['user' => ['login' => 'rev-b'], 'state' => 'APPROVED', 'submitted_at' => '2026-12-14T10:02:00Z'],
        ],
    );

    $state = app(GiteaReviewService::class)->syncCard($card);

    expect($state?->verdict)->toBe('passed')
        ->and($state?->approvals)->toBe(2)
        ->and($card->refresh()->status_id)->toBe($statuses['Done']->id)
        ->and(DB::table('activity_log')->where('card_id', $card->id)->where('action', 'review_passed')->exists())->toBeTrue();
});

it('keeps the card in Review / Testing while checks are pending', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'pending', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    $state = app(GiteaReviewService::class)->syncCard($card);

    expect($state?->verdict)->toBe('pending')
        ->and($card->refresh()->status_id)->toBe($statuses['Review / Testing']->id);
});

it('blocks manual moves to Done while checks are pending', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();
    $owner = User::factory()->create();
    $token = Jwt::sign($owner);

    fakePullRequest(
        [['context' => 'ci', 'status' => 'pending', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    // Seed state pending supaya gate membaca keadaan terakhir tanpa panggilan HTTP.
    CardReviewState::query()->create([
        'card_id' => $card->id,
        'verdict' => 'pending',
        'checks_state' => 'pending',
        'reviews_state' => 'missing',
        'approvals' => 0,
        'change_requests' => 0,
        'checked_at' => now(),
    ]);

    $this->withToken($token)
        ->patchJson("/api/cards/{$card->id}", ['statusId' => $statuses['Done']->id])
        ->assertUnprocessable()
        ->assertJsonPath('error', fn (string $message): bool => str_contains($message, 'reviewer'));
});

it('moves to Done through the sync endpoint once checks and approvals arrive', function () {
    $owner = User::factory()->create();
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard($owner);
    $token = Jwt::sign($owner);

    fakePullRequest(
        [['context' => 'ci', 'status' => 'success', 'updated_at' => '2026-12-14T10:00:00Z']],
        [['user' => ['login' => 'rev-a'], 'state' => 'APPROVED', 'submitted_at' => '2026-12-14T10:01:00Z']],
    );

    $this->withToken($token)
        ->postJson("/api/cards/{$card->id}/review-state/sync")
        ->assertOk()
        ->assertJsonPath('state.verdict', 'passed')
        ->assertJsonPath('canOverride', true);

    expect($card->refresh()->status_id)->toBe($statuses['Done']->id);
});

it('resolves a pull request that references the linked issue number', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    Http::fake([
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls/57/reviews' => Http::response([
            ['user' => ['login' => 'rev-a'], 'state' => 'APPROVED', 'submitted_at' => '2026-12-14T10:01:00Z'],
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls/42' => Http::response([], 404),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/commits/*/statuses' => Http::response([
            ['context' => 'ci', 'status' => 'success', 'updated_at' => '2026-12-14T10:00:00Z'],
        ]),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls*' => Http::response([
            [
                'number' => 57,
                'title' => 'Fitur review',
                'body' => 'Closes #42',
                'head' => ['sha' => 'sha-57'],
            ],
        ]),
    ]);

    $state = app(GiteaReviewService::class)->syncCard($card);

    expect($state?->verdict)->toBe('passed')
        ->and($card->refresh()->status_id)->toBe($statuses['Done']->id);
});

it('allows manual Done when there is no Gitea PR data at all', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();

    Http::fake([
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls/42' => Http::response([], 404),
        'https://gitea.test/api/v1/repos/agsatu/sprintly/pulls*' => Http::response([]),
    ]);

    $this->withToken(Jwt::sign(User::factory()->create()))
        ->patchJson("/api/cards/{$card->id}", ['statusId' => $statuses['Done']->id])
        ->assertOk();

    expect($card->refresh()->status_id)->toBe($statuses['Done']->id)
        ->and(DB::table('activity_log')->where('card_id', $card->id)->where('action', 'review_bypass')->exists())->toBeTrue();
});

it('lets an owner override the gate with a recorded reason', function () {
    ['statuses' => $statuses, 'card' => $card, 'owner' => $owner] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'pending', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    $token = Jwt::sign($owner);

    $this->withToken($token)
        ->postJson("/api/cards/{$card->id}/review-state/override", ['reason' => 'UAT manual disetujui PO'])
        ->assertOk()
        ->assertJsonPath('statusId', $statuses['Done']->id);

    expect($card->refresh()->status_id)->toBe($statuses['Done']->id);

    $log = DB::table('activity_log')
        ->where('card_id', $card->id)
        ->where('action', 'review_override')
        ->first();

    expect($log)->not->toBeNull()
        ->and((string) $log->metadata)->toContain('UAT manual disetujui PO');
});

it('allows manual Done for cards without Gitea links', function () {
    ['statuses' => $statuses, 'card' => $card] = makeReviewBoard();
    $card->forceFill(['created_by_id' => $card->created_by_id])->save();

    GiteaLink::query()->where('card_id', $card->id)->delete();

    $this->withToken(Jwt::sign(User::factory()->create()))
        ->patchJson("/api/cards/{$card->id}", ['statusId' => $statuses['Done']->id])
        ->assertOk();

    expect($card->refresh()->status_id)->toBe($statuses['Done']->id);
});

it('syncs the review state when a review card detail is opened', function () {
    ['card' => $card, 'owner' => $owner] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'pending', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    expect(CardReviewState::query()->where('card_id', $card->id)->exists())->toBeTrue();
    Http::assertSentCount(3); // PR, commit statuses, reviews
});

it('does not call Gitea again when the detail is reopened within the cooldown', function () {
    ['card' => $card, 'owner' => $owner] = makeReviewBoard();

    fakePullRequest(
        [['context' => 'ci', 'status' => 'pending', 'updated_at' => '2026-12-14T10:00:00Z']],
        [],
    );

    $token = Jwt::sign($owner);

    $this->withToken($token)->getJson("/api/cards/{$card->id}")->assertOk();
    $this->withToken($token)->getJson("/api/cards/{$card->id}")->assertOk();

    Http::assertSentCount(3);
});

it('does not call Gitea when opening a card that is not in review', function () {
    ['card' => $card, 'statuses' => $statuses, 'owner' => $owner] = makeReviewBoard();
    $card->update(['status_id' => $statuses['In Progress']->id]);

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    Http::assertNothingSent();
});

it('does not call Gitea when opening a review card without Gitea links', function () {
    ['card' => $card, 'owner' => $owner] = makeReviewBoard();
    GiteaLink::query()->where('card_id', $card->id)->delete();

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    Http::assertNothingSent();
});

it('resyncs when the stored review state is older than the cooldown', function () {
    ['card' => $card, 'owner' => $owner] = makeReviewBoard();

    CardReviewState::query()->create([
        'card_id' => $card->id,
        'verdict' => 'pending',
        'checks_state' => 'pending',
        'reviews_state' => 'missing',
        'approvals' => 0,
        'change_requests' => 0,
        'checked_at' => now()->subMinutes(5),
    ]);

    fakePullRequest(
        [['context' => 'ci', 'status' => 'success', 'updated_at' => '2026-12-14T10:00:00Z']],
        [['user' => ['login' => 'rev-a'], 'state' => 'APPROVED', 'submitted_at' => '2026-12-14T10:01:00Z']],
    );

    $this->withToken(Jwt::sign($owner))
        ->getJson("/api/cards/{$card->id}")
        ->assertOk();

    Http::assertSentCount(3);
});
