<?php

namespace App\Services;

use App\Models\Card;
use App\Models\Notification;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Collection;

class NotificationService
{
    /**
     * @return Collection<int, Notification>
     */
    public function listForUser(User $user): Collection
    {
        return Notification::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(30)
            ->get();
    }

    public function markRead(User $user, string $notificationId): void
    {
        Notification::query()
            ->where('id', $notificationId)
            ->where('user_id', $user->id)
            ->update(['read_at' => now()]);
    }

    /**
     * Buat satu notifikasi per push event untuk owner + member accepted
     * workspace yang repo Gitea-nya cocok, kecuali orang yang push.
     *
     * @param  array<int, array<string, mixed>>  $commits
     */
    public function createForPush(string $repoOwner, string $repoName, string $branch, ?string $pusher, array $commits): void
    {
        if ($commits === []) {
            return;
        }

        $workspaces = Workspace::query()
            ->whereRaw('LOWER(gitea_repo_owner) = ?', [mb_strtolower($repoOwner)])
            ->whereRaw('LOWER(gitea_repo_name) = ?', [mb_strtolower($repoName)])
            ->with(['members' => fn ($query) => $query->where('status', 'accepted')->select('id', 'workspace_id', 'user_id')])
            ->get(['id', 'owner_id']);

        $recipientIds = [];
        foreach ($workspaces as $workspace) {
            $recipientIds[$workspace->owner_id] = true;
            foreach ($workspace->members as $member) {
                $recipientIds[$member->user_id] = true;
            }
        }

        if ($recipientIds === []) {
            return;
        }

        $users = User::query()
            ->whereIn('id', array_keys($recipientIds))
            ->get(['id', 'gitea_username']);

        $pusherLower = $pusher !== null ? mb_strtolower($pusher) : null;
        $recipients = $users->filter(fn (User $user): bool => $pusherLower === null
            || mb_strtolower((string) $user->gitea_username) !== $pusherLower);

        if ($recipients->isEmpty()) {
            return;
        }

        $title = "Push baru di {$repoOwner}/{$repoName}";
        $message = sprintf(
            '%s push %d commit ke %s: %s',
            $pusher ?: 'Seseorang',
            count($commits),
            $branch,
            $this->firstLineOf($commits[0]['message'] ?? ''),
        );

        foreach ($recipients as $recipient) {
            Notification::create([
                'user_id' => $recipient->id,
                'type' => 'gitea_push',
                'title' => $title,
                'message' => $message,
            ]);
        }
    }

    public function createForCardAssigned(string $cardId, ?string $assigneeId, string $actorId): int
    {
        if ($assigneeId === null || $assigneeId === $actorId) {
            return 0;
        }

        $card = Card::query()
            ->with(['status:id,title,board_id', 'status.board:id,title'])
            ->find($cardId);

        if ($card === null) {
            return 0;
        }

        Notification::create([
            'user_id' => $assigneeId,
            'type' => 'card_assigned',
            'title' => "Kamu di-assign ke \"{$card->title}\"",
            'message' => sprintf(
                '%s menugaskanmu di %s · %s',
                $this->actorName($actorId),
                $card->status->board->title,
                $card->status->title,
            ),
            'url' => $this->cardUrl($card->id),
        ]);

        return 1;
    }

    /**
     * Kabari pembuat & pengerja card saat gate review Gitea lulus/gagal.
     */
    public function createForReviewResult(Card $card, string $verdict): int
    {
        $card->loadMissing([
            'status:id,title,board_id',
            'status.board:id,title',
            'creator:id,name',
            'assignees:card_id,user_id',
        ]);

        $recipients = $card->assignees->pluck('user_id');

        if ($card->creator !== null) {
            $recipients->push($card->creator->id);
        }

        $recipients = $recipients->filter()->unique()->values();

        if ($recipients->isEmpty()) {
            return 0;
        }

        $passed = $verdict === 'passed';
        $board = $card->status->board->title;

        $title = $passed
            ? "Review Gitea lulus: \"{$card->title}\""
            : "Review Gitea gagal: \"{$card->title}\"";

        $message = $passed
            ? "Semua check sukses dan reviewer menyetujui. Card naik ke Done di {$board}."
            : "Ada check gagal/error atau reviewer meminta perubahan. Card dikembalikan ke In Progress di {$board}.";

        foreach ($recipients as $recipientId) {
            Notification::create([
                'user_id' => $recipientId,
                'type' => $passed ? 'review_passed' : 'review_failed',
                'title' => $title,
                'message' => $message,
                'url' => $this->cardUrl($card->id),
            ]);
        }

        return $recipients->count();
    }

    public function createForCardComment(string $cardId, string $commenterId, string $content): int
    {
        $card = Card::query()
            ->with([
                'status:id,title,board_id',
                'status.board:id,title',
                'assignees:card_id,user_id',
            ])
            ->find($cardId);

        if ($card === null) {
            return 0;
        }

        $recipients = $card->assignees
            ->pluck('user_id')
            ->unique()
            ->reject(fn ($userId): bool => $userId === $commenterId)
            ->values();

        if ($recipients->isEmpty()) {
            return 0;
        }

        $snippet = $this->firstLineOf($content) ?: '(komentar tanpa teks)';
        $title = "Komentar baru di \"{$card->title}\"";
        $message = $this->actorName($commenterId).': '.$snippet;

        foreach ($recipients as $userId) {
            Notification::create([
                'user_id' => $userId,
                'type' => 'card_comment',
                'title' => $title,
                'message' => $message,
                'url' => $this->cardUrl($card->id),
            ]);
        }

        return $recipients->count();
    }

    /**
     * Reminder tenggat: satu notifikasi per user per card per kunci.
     */
    public function createDueReminder(User $user, Card $card, string $dedupeKey, string $title, string $message): bool
    {
        $exists = Notification::query()
            ->where('user_id', $user->id)
            ->where('dedupe_key', $dedupeKey)
            ->exists();

        if ($exists) {
            return false;
        }

        Notification::create([
            'user_id' => $user->id,
            'type' => 'due_reminder',
            'title' => $title,
            'message' => $message,
            'url' => $this->cardUrl($card->id),
            'dedupe_key' => $dedupeKey,
        ]);

        return true;
    }

    private function cardUrl(string $cardId): string
    {
        return '/card/'.$cardId;
    }

    private function firstLineOf(?string $message): string
    {
        $line = trim(explode("\n", str_replace("\r", '', (string) $message))[0]);

        return mb_strlen($line) > 100 ? mb_substr($line, 0, 100).'…' : $line;
    }

    private function actorName(?string $userId): string
    {
        if ($userId === null) {
            return 'Seseorang';
        }

        return User::query()->whereKey($userId)->value('name') ?? 'Seseorang';
    }
}
