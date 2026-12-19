<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardReviewState;
use App\Models\GiteaLink;
use App\Models\User;
use App\Services\Gitea\GiteaClient;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Gate review berbasis Gitea.
 *
 * Aturan: card yang berada di kolom "Review / Testing" hanya boleh masuk Done
 * bila integrasi Gitea menyatakan SEMUA check/CI sukses dan SEMUA reviewer PR
 * menyetujui. Sebaliknya, bila ada check gagal/error atau reviewer meminta
 * perubahan, card otomatis dikembalikan ke "In Progress".
 */
class GiteaReviewService
{
    public const REVIEW_STATUS_TITLES = ['review / testing', 'testing', 'review'];

    public const VERDICT_PASSED = 'passed';

    public const VERDICT_FAILED = 'failed';

    public const VERDICT_PENDING = 'pending';

    public const VERDICT_MISSING = 'missing';

    public function __construct(
        private readonly GiteaService $gitea,
        private readonly CardApprovalService $approvals,
    ) {}

    public function stateFor(Card $card): ?CardReviewState
    {
        return CardReviewState::query()->where('card_id', $card->id)->first();
    }

    public function isLinkedToGitea(Card $card): bool
    {
        return GiteaLink::query()->where('card_id', $card->id)->exists();
    }

    public function isInReview(Card $card): bool
    {
        $card->loadMissing('status:id,title');

        return in_array(mb_strtolower((string) $card->status->title), self::REVIEW_STATUS_TITLES, true);
    }

    /**
     * Sinkronisasi malas (lazy) saat detail card dibuka.
     *
     * Hanya berjalan untuk card Review / Testing yang tertaut Gitea, dan hanya
     * bila hasil sinkron terakhir sudah lebih tua dari jendela cooldown. Kunci
     * percobaan mencegah Gitea dipanggil berulang saat halaman di-refresh atau
     * saat Gitea sedang error. Kegagalan tidak pernah menggagalkan detail card.
     */
    public function syncCardIfStale(Card $card, int $cooldownSeconds = 60): ?CardReviewState
    {
        if (! $this->isInReview($card)) {
            return null;
        }

        if (! $this->isLinkedToGitea($card)) {
            return null;
        }

        $state = $this->stateFor($card);

        if ($state?->checked_at?->gt(now()->subSeconds($cooldownSeconds))) {
            return $state;
        }

        $attemptKey = 'gitea-review-sync-attempt:'.$card->id;

        if (Cache::has($attemptKey)) {
            return $state;
        }

        $lockKey = 'gitea-review-sync-lock:'.$card->id;

        if (! Cache::add($lockKey, true, 10)) {
            return $state;
        }

        try {
            Cache::put($attemptKey, true, $cooldownSeconds);

            return $this->syncCard($card);
        } catch (Throwable $exception) {
            Log::warning('Gagal sinkronisasi review Gitea saat membuka detail card', [
                'card_id' => $card->id,
                'message' => $exception->getMessage(),
            ]);

            return $state;
        } finally {
            Cache::forget($lockKey);
        }
    }

    /**
     * Tarik status CI + review dari Gitea untuk satu card, simpan, lalu
     * terapkan perpindahan otomatis bila card sedang di Review / Testing.
     */
    public function syncCard(Card $card): ?CardReviewState
    {
        $links = GiteaLink::query()->where('card_id', $card->id)->get();

        if ($links->isEmpty()) {
            return null;
        }

        $client = $this->gitea->reviewClient();

        $checks = [];
        $reviewers = [];
        $pullRequestFound = false;

        foreach ($links as $link) {
            $owner = $link->gitea_repo_owner;
            $repo = $link->gitea_repo_name;
            $issueNumber = (int) $link->gitea_issue_id;

            // Link bisa menunjuk langsung ke PR, atau ke issue yang punya PR
            // terpisah (nomor PR berbeda). Cari PR yang mereferensikan issue.
            $pullRequest = $client->getPullRequest($owner, $repo, $issueNumber)
                ?? $this->findPullRequestForIssue($client, $owner, $repo, $issueNumber);

            if ($pullRequest === null) {
                continue;
            }

            $pullRequestFound = true;
            $pullNumber = (int) ($pullRequest['number'] ?? $issueNumber);
            $headSha = is_array($pullRequest['head'] ?? null)
                ? ($pullRequest['head']['sha'] ?? null)
                : null;

            $statuses = is_string($headSha)
                ? $client->listCommitStatuses($owner, $repo, $headSha) ?? []
                : [];

            foreach ($this->latestByKey($statuses, 'context') as $context => $status) {
                $state = mb_strtolower((string) ($status['status'] ?? $status['state'] ?? 'pending'));
                $checks[$context] = [
                    'context' => $context,
                    'state' => $state,
                    'targetUrl' => $status['target_url'] ?? null,
                ];
            }

            $reviews = $client->listPullRequestReviews($owner, $repo, $pullNumber) ?? [];

            foreach ($this->latestByKey($reviews, 'user') as $login => $review) {
                $state = mb_strtoupper((string) ($review['state'] ?? 'PENDING'));
                $reviewers[$login] = [
                    'reviewer' => $login,
                    'state' => $state,
                ];
            }
        }

        $checkStates = array_values(array_map(
            fn (array $check): string => $check['state'],
            $checks,
        ));
        $reviewStates = array_values(array_map(
            fn (array $review): string => $review['state'],
            $reviewers,
        ));

        $failures = count(array_filter(
            $checkStates,
            fn (string $state): bool => in_array($state, ['failure', 'error'], true),
        ));
        $pending = count(array_filter($checkStates, fn (string $state): bool => $state === 'pending'));
        $approvals = count(array_filter($reviewStates, fn (string $state): bool => $state === 'APPROVED'));
        $changeRequests = count(array_filter(
            $reviewStates,
            fn (string $state): bool => in_array($state, ['REQUEST_CHANGES', 'CHANGES_REQUESTED'], true),
        ));

        $checksState = match (true) {
            $failures > 0 => 'failed',
            $checkStates === [] => 'missing',
            $pending > 0 => 'pending',
            default => 'success',
        };
        $reviewsState = match (true) {
            $changeRequests > 0 => 'changes_requested',
            $approvals > 0 => 'approved',
            default => 'missing',
        };

        $verdict = match (true) {
            ! $pullRequestFound => self::VERDICT_MISSING,
            $checksState === 'failed', $reviewsState === 'changes_requested' => self::VERDICT_FAILED,
            $checksState === 'success', $reviewsState === 'approved' => self::VERDICT_PASSED,
            default => self::VERDICT_PENDING,
        };

        $state = CardReviewState::query()->updateOrCreate(
            ['card_id' => $card->id],
            [
                'verdict' => $verdict,
                'checks_state' => $checksState,
                'reviews_state' => $reviewsState,
                'approvals' => $approvals,
                'change_requests' => $changeRequests,
                'details' => [
                    'checks' => array_values($checks),
                    'reviewers' => array_values($reviewers),
                ],
                'checked_at' => Carbon::now(),
            ],
        );

        $this->apply($card->refresh(), $state);

        return $state->refresh();
    }

    /**
     * Cari PR yang mereferensikan issue (mis. body berisi "closes #42").
     *
     * @return array<string, mixed>|null
     */
    private function findPullRequestForIssue(GiteaClient $client, string $owner, string $repo, int $issueNumber): ?array
    {
        if ($issueNumber <= 0) {
            return null;
        }

        $pattern = '/(?<![#\w])#'.preg_quote((string) $issueNumber, '/').'\b/';

        foreach ($client->listPullRequests($owner, $repo, 'all') ?? [] as $pullRequest) {
            $text = trim((string) ($pullRequest['title'] ?? '').' '.(string) ($pullRequest['body'] ?? ''));

            if (preg_match($pattern, $text) === 1) {
                return $pullRequest;
            }
        }

        return null;
    }

    /**
     * Terapkan perpindahan otomatis hanya saat card berada di Review / Testing.
     *
     * @return string|null 'returned' | 'completed' | null
     */
    public function apply(Card $card, CardReviewState $state): ?string
    {
        if (! in_array(mb_strtolower((string) $card->status->title), self::REVIEW_STATUS_TITLES, true)) {
            return null;
        }

        // Assignee yang tidak setuju mengalahkan hasil CI: kembalikan ke In Progress.
        if ($this->approvals->applyAfterVote($card) === 'returned') {
            return 'returned';
        }

        if ($state->verdict === self::VERDICT_FAILED) {
            $this->moveTo($card, 'in progress');
            $card->refresh();

            ActivityLog::create([
                'card_id' => $card->id,
                'user_id' => null,
                'action' => 'review_failed',
                'metadata' => [
                    'checksState' => $state->checks_state,
                    'reviewsState' => $state->reviews_state,
                    'changeRequests' => $state->change_requests,
                ],
            ]);

            app(NotificationService::class)->createForReviewResult($card, self::VERDICT_FAILED);

            return 'returned';
        }

        if ($state->verdict === self::VERDICT_PASSED) {
            $this->moveTo($card, 'done');
            $card->refresh();

            ActivityLog::create([
                'card_id' => $card->id,
                'user_id' => null,
                'action' => 'review_passed',
                'metadata' => [
                    'checksState' => $state->checks_state,
                    'reviewsState' => $state->reviews_state,
                    'approvals' => $state->approvals,
                ],
            ]);

            app(NotificationService::class)->createForReviewResult($card, self::VERDICT_PASSED);

            return 'completed';
        }

        return null;
    }

    /**
     * Gate manual: card tertaut Gitea hanya boleh masuk Done bila gate lulus.
     * Adaptif: bila tidak ada data Gitea sama sekali (belum pernah sinkron,
     * tidak ada PR, atau PR tanpa status CI & review), izinkan Done manual dan
     * catat sebagai bypass di audit.
     */
    public function assertCanEnterDone(Card $card, ?User $user = null): void
    {
        $approval = $this->approvals->summary($card);

        // Ada assignee yang tidak setuju → blok masuk Done.
        if ($approval['hasAssignees'] && $approval['anyRejected']) {
            throw new ApiException(
                422,
                'Ada assignee yang tidak setuju dengan perubahan ini. Minta revisi dan selesaikan persetujuan terlebih dahulu.',
            );
        }

        $allApproved = $approval['hasAssignees'] && $approval['allApproved'];

        if (! $this->isLinkedToGitea($card)) {
            if ($approval['hasAssignees'] && ! $allApproved) {
                throw new ApiException(
                    422,
                    'Semua assignee harus menyetujui sebelum card bisa masuk Done.',
                );
            }

            return;
        }

        $state = $this->stateFor($card);

        if ($state === null) {
            try {
                $state = $this->syncCard($card);
            } catch (Throwable) {
                $state = null;
            }

            if ($state === null) {
                $this->recordBypass($card, $user, 'sync_failed');

                return;
            }
        }

        if ($state->verdict === self::VERDICT_FAILED) {
            throw new ApiException(
                422,
                'Check CI/CD Gitea gagal atau reviewer meminta perubahan. Card dikembalikan ke In Progress.',
            );
        }

        // Semua assignee setuju ATAU gate Gitea lulus → izin masuk Done.
        if ($allApproved || $state->verdict === self::VERDICT_PASSED) {
            return;
        }

        $noData = $state->verdict === self::VERDICT_MISSING
            || ($state->checks_state === 'missing' && $state->reviews_state === 'missing');

        if ($noData) {
            $this->recordBypass($card, $user, 'no_gitea_data', $state);

            return;
        }

        throw new ApiException(
            422,
            'Card hanya bisa masuk Done setelah semua check Gitea sukses dan semua reviewer menyetujui, atau semua assignee menyetujui. Owner/admin bisa memakai "Paksa ke Done" dengan alasan.',
        );
    }

    /**
     * Override owner/admin: paksa card masuk Done dengan alasan tercatat.
     */
    public function override(User $user, string $cardId, string $reason): Card
    {
        $workspaceId = app(PermissionService::class)->workspaceIdFromCard($cardId);
        app(PermissionService::class)->requireAdmin($user, $workspaceId);

        $card = Card::query()->with('status:id,title,board_id')->findOrFail($cardId);
        $state = $this->stateFor($card);

        $this->moveTo($card, 'done');
        $card->refresh();

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'review_override',
            'metadata' => [
                'reason' => $reason,
                'verdict' => $state?->verdict,
                'checksState' => $state?->checks_state,
                'reviewsState' => $state?->reviews_state,
            ],
        ]);

        return $card;
    }

    private function recordBypass(Card $card, ?User $user, string $reason, ?CardReviewState $state = null): void
    {
        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user?->id,
            'action' => 'review_bypass',
            'metadata' => [
                'reason' => $reason,
                'verdict' => $state?->verdict,
                'checksState' => $state?->checks_state,
                'reviewsState' => $state?->reviews_state,
            ],
        ]);
    }

    private function moveTo(Card $card, string $statusTitle): void
    {
        $status = BoardStatus::query()
            ->where('board_id', $card->status->board_id)
            ->whereRaw('LOWER(title) = ?', [$statusTitle])
            ->orderBy('position')
            ->first();

        if ($status === null) {
            return;
        }

        $maxPosition = Card::query()->where('status_id', $status->id)->max('position');
        $isDone = mb_strtolower((string) $status->title) === 'done';

        $card->update([
            'status_id' => $status->id,
            'position' => ((int) $maxPosition) + 1,
            'is_done' => $isDone,
            'completed_at' => $isDone ? ($card->completed_at ?? now()) : null,
        ]);

        // Keluar dari Review / Testing → hapus persetujuan assignee.
        $this->approvals->resetVotes($card);
    }

    /**
     * Ambil entri terbaru per kunci (context untuk status, user untuk review).
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array<string, array<string, mixed>>
     */
    private function latestByKey(array $items, string $key): array
    {
        $latest = [];

        foreach ($items as $item) {
            if ($key === 'user') {
                $user = $item['user'] ?? null;
                $value = is_array($user)
                    ? (string) ($user['login'] ?? $user['username'] ?? 'unknown')
                    : 'unknown';
            } else {
                $value = (string) ($item[$key] ?? 'default');
            }

            $timestamp = (string) ($item['updated_at']
                ?? $item['submitted_at']
                ?? $item['created_at']
                ?? '');

            if (! isset($latest[$value]) || $timestamp >= $latest[$value]['timestamp']) {
                $latest[$value] = ['timestamp' => $timestamp] + $item;
            }
        }

        return $latest;
    }
}
