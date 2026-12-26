<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardReviewVote;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Persetujuan assignee pada tahap Review / Testing.
 *
 * Setiap assignee bisa memberi vote "approve" (setuju) atau "reject" (tidak
 * setuju) terhadap perubahan (screenshot/commit/pull request) pada card.
 *
 * Aturan gabungan dengan gate Gitea (lihat GiteaReviewService):
 * - (semua assignee setuju) ATAU (CI/CD Gitea lulus)  → boleh masuk Done.
 * - (ada assignee tidak setuju) ATAU (CI/CD Gitea gagal) → kembali ke In Progress.
 */
class CardApprovalService
{
    public const VOTE_APPROVE = 'approve';

    public const VOTE_REJECT = 'reject';

    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * Ringkasan vote seluruh assignee terhadap satu card.
     *
     * @return array{
     *     hasAssignees: bool,
     *     total: int,
     *     approved: int,
     *     rejected: int,
     *     pending: int,
     *     allApproved: bool,
     *     anyRejected: bool,
     *     canVote: bool,
     *     myVote: string|null,
     *     voters: array<int, array{userId: string, name: string|null, avatarUrl: string|null, vote: string|null, note: string|null}>
     * }
     */
    public function summary(Card $card, ?User $viewer = null): array
    {
        $assignees = $card->assignees()
            ->with('user:id,name,avatar_url')
            ->get();

        $votes = $card->reviewVotes()->get()->keyBy('user_id');

        $approved = 0;
        $rejected = 0;
        $pending = 0;
        $voters = [];
        $myVote = null;
        $canVote = false;

        foreach ($assignees as $assignee) {
            $vote = $votes->get($assignee->user_id)?->vote;

            if ($vote === self::VOTE_APPROVE) {
                $approved++;
            } elseif ($vote === self::VOTE_REJECT) {
                $rejected++;
            } else {
                $pending++;
            }

            if ($viewer !== null && $viewer->id === $assignee->user_id) {
                $canVote = true;
                $myVote = $vote;
            }

            $voters[] = [
                'userId' => $assignee->user_id,
                'name' => $assignee->user->name,
                'avatarUrl' => $assignee->user->avatar_url,
                'vote' => $vote,
                'note' => $votes->get($assignee->user_id)?->note,
            ];
        }

        $total = $assignees->count();

        return [
            'hasAssignees' => $total > 0,
            'total' => $total,
            'approved' => $approved,
            'rejected' => $rejected,
            'pending' => $pending,
            'allApproved' => $total > 0 && $approved === $total,
            'anyRejected' => $rejected > 0,
            'canVote' => $canVote,
            'myVote' => $myVote,
            'voters' => $voters,
        ];
    }

    /**
     * Simpan/perbarui vote assignee, lalu terapkan perpindahan otomatis bila
     * ada yang tidak setuju (card kembali ke In Progress).
     *
     * @return array{summary: array<string, mixed>, statusId: string}
     */
    public function castVote(User $user, string $cardId, string $vote, ?string $note = null): array
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        if (! in_array($vote, [self::VOTE_APPROVE, self::VOTE_REJECT], true)) {
            throw new ApiException(400, 'Pilihan persetujuan tidak valid.');
        }

        $card = Card::query()
            ->with('status:id,title,board_id')
            ->findOrFail($cardId);

        $isAssignee = $card->assignees()->where('user_id', $user->id)->exists();

        if (! $isAssignee) {
            throw new ApiException(422, 'Hanya assignee card yang bisa memberi persetujuan.');
        }

        CardReviewVote::query()->updateOrCreate(
            ['card_id' => $card->id, 'user_id' => $user->id],
            ['vote' => $vote, 'note' => $note],
        );

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => $vote === self::VOTE_APPROVE ? 'review_approved' : 'review_rejected',
            'metadata' => ['note' => $note],
        ]);

        $this->applyAfterVote($card->refresh());

        $card->refresh();

        return [
            'summary' => $this->summary($card, $user),
            'statusId' => $card->status_id,
        ];
    }

    /**
     * Bila card di Review / Testing dan ada assignee yang tidak setuju, kembalikan
     * ke In Progress.
     *
     * @return string|null 'returned' | null
     */
    public function applyAfterVote(Card $card): ?string
    {
        if (! in_array(mb_strtolower((string) $card->status->title), GiteaReviewService::REVIEW_STATUS_TITLES, true)) {
            return null;
        }

        if (! $this->summary($card)['anyRejected']) {
            return null;
        }

        $this->moveTo($card, 'in progress');
        $card->refresh();

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => null,
            'action' => 'review_vote_rejected',
            'metadata' => ['reason' => 'assignee_rejected'],
        ]);

        app(NotificationService::class)->createForReviewResult($card, GiteaReviewService::VERDICT_FAILED);

        return 'returned';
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

        DB::transaction(function () use ($card, $status): void {
            // Kunci baris status tujuan agar posisi tidak bentrok antarpemuatan.
            DB::table('statuses')->where('id', $status->id)->lockForUpdate()->first();

            $maxPosition = Card::query()->where('status_id', $status->id)->max('position');
            $isDone = mb_strtolower((string) $status->title) === 'done';

            $card->update([
                'status_id' => $status->id,
                'position' => ((int) $maxPosition) + 1,
                'is_done' => $isDone,
                'completed_at' => $isDone ? ($card->completed_at ?? now()) : null,
            ]);

            // Keluar dari Review / Testing → hapus semua persetujuan assignee.
            $this->resetVotes($card);
        });
    }

    /**
     * Hapus seluruh vote persetujuan assignee untuk satu card (dipakai saat
     * card keluar dari tahap Review / Testing agar tidak ada approval basi).
     */
    public function resetVotes(Card $card): void
    {
        CardReviewVote::query()->where('card_id', $card->id)->delete();
    }
}
