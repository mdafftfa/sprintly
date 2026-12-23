<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\ActivityLog;
use App\Models\Comment;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

class CommentService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return Collection<int, Comment>
     */
    public function listByCard(User $user, string $cardId): Collection
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireMembership($user, $workspaceId);

        return Comment::query()
            ->where('card_id', $cardId)
            ->orderBy('created_at')
            ->with('user:id,name,avatar_url')
            ->get();
    }

    public function create(User $user, string $cardId, string $content): Comment
    {
        $workspaceId = $this->permissions->workspaceIdFromCard($cardId);
        $this->permissions->requireContributor($user, $workspaceId);

        $comment = Comment::create([
            'content' => $content,
            'card_id' => $cardId,
            'user_id' => $user->id,
        ]);

        ActivityLog::create([
            'card_id' => $cardId,
            'user_id' => $user->id,
            'action' => 'comment_added',
        ]);

        try {
            app(NotificationService::class)->createForCardComment($cardId, $user->id, $content);
        } catch (\Throwable $exception) {
            report($exception);
        }

        return $comment->load('user:id,name,avatar_url');
    }

    public function remove(User $user, string $commentId): void
    {
        $comment = Comment::find($commentId);

        if ($comment === null) {
            throw new ApiException(404, 'Comment not found');
        }

        $workspaceId = $this->permissions->workspaceIdFromCard($comment->card_id);
        $this->permissions->requireContributor($user, $workspaceId);

        // Hanya penulis komentar atau admin/owner workspace yang boleh menghapus.
        if ($comment->user_id !== $user->id) {
            $role = $this->permissions->role($user, $workspaceId);

            if ($role !== 'owner' && $role !== 'admin') {
                throw new ApiException(403, 'Kamu cuma bisa menghapus komentar milikmu sendiri');
            }
        }

        $comment->delete();
    }
}
