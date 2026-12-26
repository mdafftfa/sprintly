<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\BoardStatus;
use App\Models\Card;
use App\Models\CardAssignee;
use App\Models\CardLabel;
use App\Models\ChecklistItem;
use App\Models\ChecklistItemRef;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class CardService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @param  array{title: string, description?: string|null, priority?: string|null, dueDate?: string|null}  $data
     */
    public function create(User $user, string $statusId, array $data): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromList($statusId);
        $role = $this->permissions->requireContributor($user, $workspaceId);

        $status = BoardStatus::query()->find($statusId);

        if ($status === null || ! in_array(mb_strtolower(trim($status->title)), ['to do', 'todo'], true)) {
            throw new ApiException(422, 'Card baru harus dibuat di status To Do.');
        }

        return DB::transaction(function () use ($user, $statusId, $data, $role): Card {
            // Kunci baris status agar dua request bersamaan tidak memperoleh
            // position yang sama (serialisasi per kolom status).
            DB::table('statuses')->where('id', $statusId)->lockForUpdate()->first();

            $maxPosition = Card::query()->where('status_id', $statusId)->max('position');

            $card = Card::create([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'priority' => $data['priority'] ?? 'normal',
                'due_date' => ! empty($data['dueDate']) ? Carbon::parse($data['dueDate']) : null,
                'status_id' => $statusId,
                'position' => ($maxPosition ?? -1) + 1,
                'created_by_id' => $user->id,
                'source' => 'manual',
                'creator_role' => $role,
            ]);

            // Pembuat card otomatis menjadi assignee agar bisa ikut memberi vote
            // setuju/tidak setuju saat card berada di Review / Testing.
            CardAssignee::firstOrCreate([
                'card_id' => $card->id,
                'user_id' => $user->id,
            ]);

            ActivityLog::create([
                'card_id' => $card->id,
                'user_id' => $user->id,
                'action' => 'card_created',
                'metadata' => ['title' => $card->title],
            ]);

            return $card->load('assignees.user:id,name,avatar_url');
        });
    }

    public function getById(User $user, string $cardId): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        $card = Card::query()
            ->with([
                'status:id,title,board_id',
                'creator:id,name,avatar_url',
                'labels.label',
                'assignees.user:id,name,avatar_url',
                'comments' => fn ($query) => $query
                    ->orderBy('created_at')
                    ->with('user:id,name,avatar_url'),
                'attachments' => fn ($query) => $query
                    ->orderByDesc('created_at')
                    ->with('user:id,name,avatar_url'),
                'giteaLinks',
                'checklistItems' => fn ($query) => $query
                    ->orderBy('position')
                    ->with('refs'),
            ])
            ->find($cardId);

        if ($card === null) {
            throw new ApiException(404, 'Card not found');
        }

        return $card;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(User $user, string $cardId, array $data): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $card = Card::query()->findOrFail($cardId);
        $payload = Arr::only($data, ['title', 'description', 'priority', 'position', 'statusId']);

        if (array_key_exists('statusId', $payload)) {
            $payload['status_id'] = $payload['statusId'];
            unset($payload['statusId']);
        }

        if (array_key_exists('dueDate', $data)) {
            $payload['due_date'] = ! empty($data['dueDate']) ? Carbon::parse($data['dueDate']) : null;
        }

        // Bila status ikut diubah, status menjadi sumber kebenaran sehingga
        // is_done selalu diturunkan dari status tujuan. Ini mencegah kombinasi
        // kontradiktif seperti status Done dengan is_done=false. Toggle manual
        // isDone hanya berlaku saat request tidak menyertakan statusId.
        $statusProvided = array_key_exists('status_id', $payload);

        if (! $statusProvided && array_key_exists('isDone', $data)) {
            $payload['is_done'] = (bool) $data['isDone'];
            $payload['completed_at'] = $data['isDone'] ? now() : null;
        }

        $leftReview = false;

        if ($statusProvided && $payload['status_id'] !== $card->status_id) {
            $newStatus = BoardStatus::query()->whereKey($payload['status_id'])->first();
            $currentStatus = BoardStatus::query()->whereKey($card->status_id)->first();

            if (! $newStatus instanceof BoardStatus) {
                throw new ApiException(422, 'Status tujuan tidak ditemukan.');
            }

            // Status tujuan wajib berada pada board yang sama dengan card agar
            // card tidak bisa dipindah lintas board/workspace lewat statusId.
            if ($currentStatus instanceof BoardStatus && $newStatus->board_id !== $currentStatus->board_id) {
                throw new ApiException(422, 'Status tujuan harus berada pada board yang sama dengan card.');
            }

            $currentTitle = $currentStatus instanceof BoardStatus
                ? mb_strtolower($currentStatus->title)
                : '';
            $newTitle = mb_strtolower($newStatus->title);

            // Gate Gitea: card tertaut hanya boleh masuk Done setelah check CI
            // sukses dan semua reviewer PR menyetujui.
            if ($newTitle === 'done' && $currentTitle !== 'done') {
                app(GiteaReviewService::class)->assertCanEnterDone($card, $user);
            }

            if (in_array($currentTitle, ['to do', 'todo'], true) && $newTitle === 'in progress') {
                if (! $card->checklistItems()->exists()) {
                    throw new ApiException(422, 'Tambahkan minimal 1 checklist sebelum mulai mengerjakan card.');
                }
            }

            $enteringReview = ! in_array($currentTitle, GiteaReviewService::REVIEW_STATUS_TITLES, true)
                && in_array($newTitle, GiteaReviewService::REVIEW_STATUS_TITLES, true);

            if ($enteringReview) {
                $hasCommitLink = $card->checklistItems()->whereHas('refs')->exists();
                $hasPrLink = $card->giteaLinks()->exists();

                if (! $hasCommitLink && ! $hasPrLink) {
                    throw new ApiException(
                        422,
                        'Tautkan minimal 1 checklist ke commit Gitea atau tautkan card ke PR/issue Gitea sebelum mengajukan Review / Testing.',
                    );
                }
            }

            // Status adalah sumber kebenaran: is_done/completed_at selalu
            // mengikuti status tujuan ketika status berubah, sehingga isDone
            // dari klien tidak bisa menciptakan keadaan yang bertentangan.
            $isDoneNow = $newTitle === 'done';
            $payload['is_done'] = $isDoneNow;
            $payload['completed_at'] = $isDoneNow
                ? ($card->completed_at ?? now())
                : null;

            // Keluar dari Review / Testing → hapus persetujuan assignee basi.
            $leftReview = in_array($currentTitle, GiteaReviewService::REVIEW_STATUS_TITLES, true)
                && ! in_array($newTitle, GiteaReviewService::REVIEW_STATUS_TITLES, true);
        }

        $card->update($payload);

        if ($leftReview) {
            app(CardApprovalService::class)->resetVotes($card);
        }

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_updated',
            'metadata' => $data,
        ]);

        return $card->refresh();
    }

    public function archive(User $user, string $cardId): Card
    {
        $card = Card::query()->with('creator.role')->findOrFail($cardId);
        $this->permissions->requireCanDeleteCard($user, $card);

        $card->update(['archived_at' => now()]);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_archived',
            'metadata' => ['title' => $card->title],
        ]);

        return $card->refresh();
    }

    public function restore(User $user, string $cardId): Card
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $card = Card::findOrFail($cardId);
        $card->update(['archived_at' => null]);

        ActivityLog::create([
            'card_id' => $card->id,
            'user_id' => $user->id,
            'action' => 'card_restored',
            'metadata' => ['title' => $card->title],
        ]);

        return $card->refresh();
    }

    public function remove(User $user, string $cardId): void
    {
        $card = Card::query()->with('creator.role')->findOrFail($cardId);
        $this->permissions->requireCanDeleteCard($user, $card);

        $card->delete();
    }

    public function addLabel(User $user, string $cardId, string $labelId): CardLabel
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        return CardLabel::create([
            'card_id' => $cardId,
            'label_id' => $labelId,
        ]);
    }

    public function removeLabel(User $user, string $cardId, string $labelId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $deleted = CardLabel::query()
            ->where('card_id', $cardId)
            ->where('label_id', $labelId)
            ->delete();

        if ($deleted === 0) {
            throw new ApiException(404, 'Resource not found');
        }
    }

    public function addAssignee(User $user, string $cardId, string $assigneeUserId): CardAssignee
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $card = Card::query()->findOrFail($cardId);
        $this->assertCanManageAssignees($user, $card, $workspaceId);

        try {
            $assignment = CardAssignee::query()->firstOrCreate([
                'card_id' => $card->id,
                'user_id' => $assigneeUserId,
            ]);
        } catch (QueryException) {
            // Dua request bersamaan: baris sudah dibuat oleh request lain.
            $assignment = CardAssignee::query()
                ->where('card_id', $card->id)
                ->where('user_id', $assigneeUserId)
                ->firstOrFail();
        }

        if ($assignment->wasRecentlyCreated) {
            try {
                app(NotificationService::class)->createForCardAssigned($card->id, $assigneeUserId, $user->id);
            } catch (\Throwable $exception) {
                report($exception);
            }
        }

        return $assignment;
    }

    public function removeAssignee(User $user, string $cardId, string $assigneeUserId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $card = Card::query()->findOrFail($cardId);
        $this->assertCanManageAssignees($user, $card, $workspaceId);

        // Pembuat card selalu menjadi assignee agar dapat ikut memberi vote;
        // menghapus dirinya sendiri tidak diizinkan. Assignee lain tetap bisa
        // dihapus oleh pembuat.
        if ($card->created_by_id !== null && $card->created_by_id === $assigneeUserId) {
            throw new ApiException(403, 'Pembuat card tidak dapat menghapus dirinya sendiri sebagai assignee.');
        }

        $deleted = CardAssignee::query()
            ->where('card_id', $card->id)
            ->where('user_id', $assigneeUserId)
            ->delete();

        if ($deleted === 0) {
            throw new ApiException(404, 'Resource not found');
        }
    }

    /**
     * @return Collection<int, ActivityLog>
     */
    public function listActivity(User $user, string $cardId): Collection
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return ActivityLog::query()
            ->where('card_id', $cardId)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->with('user:id,name,avatar_url')
            ->get();
    }

    public function addChecklistItem(User $user, string $cardId, string $content): ChecklistItem
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        return DB::transaction(function () use ($cardId, $content): ChecklistItem {
            // Kunci baris card agar posisi checklist tidak bentrok antarpemuatan.
            DB::table('cards')->where('id', $cardId)->lockForUpdate()->first();

            $maxPosition = ChecklistItem::query()->where('card_id', $cardId)->max('position');

            return ChecklistItem::create([
                'card_id' => $cardId,
                'content' => $content,
                'position' => ($maxPosition ?? -1) + 1,
            ]);
        });
    }

    /**
     * @param  array{content?: string|null, isDone?: bool|null}  $data
     */
    public function updateChecklistItem(User $user, string $cardId, string $itemId, array $data): ChecklistItem
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $item = ChecklistItem::query()
            ->where('id', $itemId)
            ->where('card_id', $cardId)
            ->first();

        if ($item === null) {
            throw new ApiException(404, 'Checklist item not found');
        }

        $payload = [];

        if (array_key_exists('content', $data)) {
            $payload['content'] = $data['content'];
        }

        if (array_key_exists('isDone', $data)) {
            $isDone = (bool) $data['isDone'];
            $hasRefs = $item->refs()->exists();

            if ($isDone !== $hasRefs) {
                throw new ApiException(
                    422,
                    $isDone
                        ? 'Checklist hanya bisa dicentang dengan menautkan commit Gitea.'
                        : 'Lepas tautan commit Gitea terlebih dahulu untuk mengosongkan checklist.',
                );
            }

            $payload['is_done'] = $isDone;
        }

        $item->update($payload);

        return $item->refresh();
    }

    public function removeChecklistItem(User $user, string $cardId, string $itemId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $item = ChecklistItem::query()
            ->where('id', $itemId)
            ->where('card_id', $cardId)
            ->first();

        if ($item === null) {
            throw new ApiException(404, 'Checklist item not found');
        }

        $item->delete();
    }

    /**
     * Tautkan item checklist ke satu commit Gitea; item otomatis ditandai selesai.
     * Hanya boleh dilakukan saat card berada di status In Progress.
     *
     * @param  array<string, mixed>  $data
     */
    public function linkChecklistCommit(User $user, string $cardId, string $itemId, array $data): ChecklistItemRef
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $item = ChecklistItem::query()
            ->where('id', $itemId)
            ->where('card_id', $cardId)
            ->first();

        if ($item === null) {
            throw new ApiException(404, 'Checklist item not found');
        }

        $this->assertCardIsInProgress($cardId);

        $ref = ChecklistItemRef::query()->updateOrCreate(
            [
                'checklist_item_id' => $item->id,
                'ref_key' => (string) $data['sha'],
            ],
            [
                'message' => $data['message'] ?? null,
                'author' => $data['author'] ?? null,
                'url' => $data['url'] ?? null,
                'branch' => $data['branch'] ?? null,
            ],
        );

        $item->update(['is_done' => true]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'checklist_commit_linked',
            'metadata' => [
                'item' => $item->content,
                'sha' => $ref->ref_key,
                'branch' => $ref->branch,
            ],
        ]);

        return $ref->refresh();
    }

    public function unlinkChecklistCommit(User $user, string $cardId, string $itemId, string $refId): void
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $ref = ChecklistItemRef::query()
            ->where('id', $refId)
            ->where('checklist_item_id', $itemId)
            ->first();

        if ($ref === null) {
            throw new ApiException(404, 'Commit link not found');
        }

        $this->assertCardIsInProgress($cardId);

        $ref->delete();

        $hasRefs = ChecklistItemRef::query()
            ->where('checklist_item_id', $itemId)
            ->exists();

        ChecklistItem::query()
            ->whereKey($itemId)
            ->update(['is_done' => $hasRefs]);
    }

    private function assertCardIsInProgress(string $cardId): void
    {
        $card = Card::query()->findOrFail($cardId);
        $statusTitle = BoardStatus::query()->whereKey($card->status_id)->value('title');
        $normalized = is_string($statusTitle) ? mb_strtolower(trim($statusTitle)) : '';

        if ($normalized !== 'in progress') {
            throw new ApiException(422, 'Tautkan commit hanya bisa dilakukan saat card berada di status In Progress.');
        }
    }

    /**
     * Hanya pembuat card yang boleh mengelola assignee. Card tanpa pembuat
     * (mis. hasil impor Gitea) dikelola Admin/owner workspace.
     */
    private function assertCanManageAssignees(User $user, Card $card, string $workspaceId): void
    {
        if ($card->created_by_id === null) {
            $this->permissions->requireAdmin($user, $workspaceId);

            return;
        }

        $this->permissions->requireCardCreator($user, $card);
    }
}
