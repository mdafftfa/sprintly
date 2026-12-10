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
            ->withCount('lists')
            ->orderByDesc('archived_at')
            ->get()
            ->map(fn (Board $board): array => [
                'id' => $board->id,
                'title' => $board->title,
                'color' => $board->color,
                'archivedAt' => $board->archived_at?->toJSON(),
                '_count' => ['lists' => $board->lists_count],
            ])
            ->values();

        $cards = Card::query()
            ->whereNotNull('archived_at')
            ->whereHas('list.board', fn ($query) => $query
                ->where('workspace_id', $workspaceId)
                ->whereNull('archived_at'))
            ->with(['list:id,title,board_id', 'list.board:id,title'])
            ->orderByDesc('archived_at')
            ->get()
            ->map(fn (Card $card): array => [
                'id' => $card->id,
                'title' => $card->title,
                'archivedAt' => $card->archived_at?->toJSON(),
                'list' => [
                    'title' => $card->list?->title,
                    'board' => [
                        'id' => $card->list?->board?->id,
                        'title' => $card->list?->board?->title,
                    ],
                ],
            ])
            ->values();

        return ['boards' => $boards, 'cards' => $cards];
    }
}
