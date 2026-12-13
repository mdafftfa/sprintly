"use client";

import * as React from "react";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { Column } from "@/components/board/column";
import type { Board, BoardStatus, Card } from "@/types";

export function BoardView({
  board,
  onCardClick,
  onCardToggledDone,
  onStatusUpdated,
  onStatusDeleted,
  visibleCardIds,
  dragDisabled,
}: {
  board: Board;
  onCardClick: (card: Card) => void;
  onCardToggledDone: (card: Card, nextDone: boolean) => void;
  onStatusUpdated: (statusId: string, patch: Partial<BoardStatus>) => void;
  onStatusDeleted: (statusId: string) => void;
  visibleCardIds: Set<string> | null;
  dragDisabled: boolean;
}) {
  return (
    <div
      className="flex h-full gap-4"
      style={{ minHeight: "calc(100vh - 220px)" }}
    >
      <SortableContext
        items={board.statuses.map((l) => l.id)}
        strategy={verticalListSortingStrategy}
      >
        {board.statuses.map((status) => (
          <Column
            key={status.id}
            status={status}
            onCardClick={onCardClick}
            onCardToggledDone={onCardToggledDone}
            onStatusUpdated={onStatusUpdated}
            onStatusDeleted={onStatusDeleted}
            visibleCardIds={visibleCardIds}
            dragDisabled={dragDisabled}
          />
        ))}
      </SortableContext>
    </div>
  );
}
