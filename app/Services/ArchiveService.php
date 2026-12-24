<?php

namespace App\Services;

use App\Models\Board;
use App\Models\Card;
use App\Models\User;

class ArchiveService
{
    public function __construct(private readonly PermissionService $permissions) {}

    /**
     * @return array<string, mixed>
     */
    public function listForWorkspace(User $user, string $workspaceId): array
    {
        $this->permissions->requireMembership($user, $workspaceId);

        $boards = Board::query()
            ->where('workspace_id', $workspaceId)
            ->whereNotNull('archived_at')
            ->withCount('statuses')
            ->orderByDesc('archived_at')
            ->get()
            ->map(fn (Board $board): array => [
                'id' => $board->id,
                'title' => $board->title,
                'color' => $board->color,
                'archivedAt' => $board->archived_at?->toJSON(),
                '_count' => ['statuses' => $board->statuses_count],
            ])
            ->values();

        $cards = Card::query()
            ->whereNotNull('archived_at')
            ->whereHas('status.board', fn ($query) => $query
                ->where('workspace_id', $workspaceId)
                ->whereNull('archived_at'))
            ->with(['status:id,title,board_id', 'status.board:id,title', 'creator.role'])
            ->orderByDesc('archived_at')
            ->get()
            ->map(fn (Card $card): array => [
                'id' => $card->id,
                'title' => $card->title,
                'archivedAt' => $card->archived_at?->toJSON(),
                'canDelete' => $this->permissions->canDeleteCard($user, $card),
                'status' => [
                    'title' => $card->status->title,
                    'board' => [
                        'id' => $card->status->board->id,
                        'title' => $card->status->board->title,
                    ],
                ],
            ])
            ->values();

        return ['boards' => $boards, 'cards' => $cards];
    }
}
