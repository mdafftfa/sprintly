<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\TimeEntry;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;

class TimeTrackingService
{
    public function __construct(private readonly PermissionService $permissions) {}

    public function getRunningTimer(User $user): ?TimeEntry
    {
        return TimeEntry::query()
            ->where('user_id', $user->id)
            ->whereNull('ended_at')
            ->with(['card:id,title,status_id', 'card.status:id,title,board_id', 'card.status.board:id,title,workspace_id'])
            ->first();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function startTimer(User $user, string $cardId, array $data): TimeEntry
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        if ($this->runningEntry($user) !== null) {
            throw new ApiException(409, 'Kamu masih punya timer berjalan. Hentikan dulu sebelum memulai yang baru.');
        }

        $entry = TimeEntry::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'started_at' => Carbon::now(),
            'note' => $data['note'] ?? null,
        ]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'timer_started',
            'metadata' => ['entryId' => $entry->id],
        ]);

        return $entry;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function stopTimer(User $user, array $data): TimeEntry
    {
        $running = $this->runningEntry($user);

        if ($running === null) {
            throw new ApiException(400, 'Tidak ada timer yang sedang berjalan');
        }

        $endedAt = Carbon::now();
        $duration = max(1, (int) round(abs($endedAt->diffInSeconds($running->started_at))));

        $payload = ['ended_at' => $endedAt, 'duration' => $duration];
        if (array_key_exists('note', $data)) {
            $payload['note'] = $data['note'];
        }

        $running->update($payload);

        ActivityLog::create([
            'card_id' => $running->card_id,
            'user_id' => $user->id,
            'action' => 'timer_stopped',
            'metadata' => ['entryId' => $running->id, 'duration' => $duration],
        ]);

        return $running->refresh();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function addManualEntry(User $user, string $cardId, array $data): TimeEntry
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $start = Carbon::parse($data['startedAt']);
        $end = Carbon::parse($data['endedAt']);

        if ($end->lessThanOrEqualTo($start)) {
            throw new ApiException(400, 'Waktu selesai harus setelah waktu mulai');
        }

        $duration = (int) round(abs($end->diffInSeconds($start)));

        $entry = TimeEntry::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'started_at' => $start,
            'ended_at' => $end,
            'duration' => $duration,
            'note' => $data['note'] ?? null,
            'billable' => (bool) ($data['billable'] ?? false),
        ]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'time_logged_manual',
            'metadata' => ['entryId' => $entry->id, 'duration' => $duration],
        ]);

        return $entry;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateEntry(User $user, string $entryId, array $data): TimeEntry
    {
        $entry = TimeEntry::find($entryId);

        if ($entry === null) {
            throw new ApiException(404, 'Time entry not found');
        }

        if ($entry->user_id !== $user->id) {
            throw new ApiException(403, 'Kamu cuma bisa edit entry milikmu sendiri');
        }

        $patch = [];
        if (array_key_exists('note', $data)) {
            $patch['note'] = $data['note'];
        }
        if (array_key_exists('billable', $data)) {
            $patch['billable'] = (bool) $data['billable'];
        }

        if (array_key_exists('startedAt', $data) || array_key_exists('endedAt', $data)) {
            $start = ! empty($data['startedAt']) ? Carbon::parse($data['startedAt']) : $entry->started_at;
            $end = ! empty($data['endedAt']) ? Carbon::parse($data['endedAt']) : $entry->ended_at;

            if ($end === null || $end->lessThanOrEqualTo($start)) {
                throw new ApiException(400, 'Waktu selesai harus setelah waktu mulai');
            }

            $patch['started_at'] = $start;
            $patch['ended_at'] = $end;
            $patch['duration'] = (int) round(abs($end->diffInSeconds($start)));
        }

        $entry->update($patch);

        return $entry->refresh();
    }

    public function removeEntry(User $user, string $entryId): void
    {
        $entry = TimeEntry::find($entryId);

        if ($entry === null) {
            throw new ApiException(404, 'Time entry not found');
        }

        if ($entry->user_id !== $user->id) {
            throw new ApiException(403, 'Kamu cuma bisa hapus entry milikmu sendiri');
        }

        $entry->delete();
    }

    /**
     * @return Collection<int, TimeEntry>
     */
    public function listByCard(User $user, string $cardId): Collection
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return TimeEntry::query()
            ->where('card_id', $cardId)
            ->with(['user:id,name,avatar_url'])
            ->orderByDesc('started_at')
            ->get();
    }

    /**
     * @return array<string, int>
     */
    public function summaryByBoard(User $user, string $boardId): array
    {
        $workspaceId = $this->permissions->workspaceIdFromBoard($boardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $rows = TimeEntry::query()
            ->join('cards', 'cards.id', '=', 'time_entries.card_id')
            ->join('statuses', 'statuses.id', '=', 'cards.status_id')
            ->whereNotNull('time_entries.ended_at')
            ->where('statuses.board_id', $boardId)
            ->groupBy('time_entries.card_id')
            ->selectRaw('time_entries.card_id as card_id, SUM(time_entries.duration) as total')
            ->pluck('total', 'card_id');

        return $rows->map(fn ($value): int => (int) $value)->all();
    }

    /**
     * @param  array{workspaceId: string, from?: string|null, to?: string|null, cardId?: string|null}  $filters
     * @return array<string, mixed>
     */
    public function report(User $user, array $filters): array
    {
        $workspaceId = $filters['workspaceId'];
        $this->permissions->requireMembership($user, $workspaceId);

        $query = TimeEntry::query()
            ->whereNotNull('ended_at')
            ->whereHas('card.status.board', fn ($q) => $q->where('workspace_id', $workspaceId))
            ->with(['user:id,name,avatar_url', 'card:id,title,status_id', 'card.status:id,title,board_id', 'card.status.board:id,title']);

        if (! empty($filters['from'])) {
            $query->where('started_at', '>=', Carbon::parse($filters['from']));
        }
        if (! empty($filters['to'])) {
            $query->where('started_at', '<=', Carbon::parse($filters['to']));
        }
        if (! empty($filters['cardId'])) {
            $query->where('card_id', $filters['cardId']);
        }

        $entries = $query->orderByDesc('started_at')->get();

        $perUser = [];
        $perCard = [];
        $total = ['duration' => 0, 'billableDuration' => 0, 'entries' => $entries->count()];

        foreach ($entries as $entry) {
            $duration = (int) ($entry->duration ?? 0);
            $total['duration'] += $duration;
            if ($entry->billable) {
                $total['billableDuration'] += $duration;
            }

            if (! isset($perUser[$entry->user_id])) {
                $perUser[$entry->user_id] = [
                    'user' => [
                        'id' => $entry->user->id,
                        'name' => $entry->user->name,
                        'avatarUrl' => $entry->user->avatar_url,
                    ],
                    'duration' => 0,
                    'billableDuration' => 0,
                    'entries' => 0,
                ];
            }
            $perUser[$entry->user_id]['duration'] += $duration;
            $perUser[$entry->user_id]['entries']++;
            if ($entry->billable) {
                $perUser[$entry->user_id]['billableDuration'] += $duration;
            }

            if (! isset($perCard[$entry->card_id])) {
                $perCard[$entry->card_id] = [
                    'card' => [
                        'id' => $entry->card->id,
                        'title' => $entry->card->title,
                        'status' => [
                            'board' => [
                                'id' => $entry->card->status->board->id,
                                'title' => $entry->card->status->board->title,
                            ],
                        ],
                    ],
                    'duration' => 0,
                    'billableDuration' => 0,
                    'entries' => 0,
                ];
            }
            $perCard[$entry->card_id]['duration'] += $duration;
            $perCard[$entry->card_id]['entries']++;
            if ($entry->billable) {
                $perCard[$entry->card_id]['billableDuration'] += $duration;
            }
        }

        usort($perUser, fn ($a, $b): int => $b['duration'] <=> $a['duration']);
        usort($perCard, fn ($a, $b): int => $b['duration'] <=> $a['duration']);

        return [
            'total' => $total,
            'perUser' => $perUser,
            'perCard' => $perCard,
            'entries' => $entries,
        ];
    }

    private function runningEntry(User $user): ?TimeEntry
    {
        return TimeEntry::query()
            ->where('user_id', $user->id)
            ->whereNull('ended_at')
            ->first();
    }
}
