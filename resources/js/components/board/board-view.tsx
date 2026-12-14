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
  visibleCardIds,
  dragDisabled,
}: {
  board: Board;
  onCardClick: (card: Card) => void;
  visibleCardIds: Set<string> | null;
  dragDisabled: boolean;
}) {
  return (
    <div
      className="flex h-full items-stretch gap-4"
      style={{ minHeight: "calc(100vh - 220px)" }}
    >
      <SortableContext
        items={board.statuses.map((l) => l.id)}
        strategy={verticalListSortingStrategy}
      >
        {board.statuses.map((status) => (
          <div
            key={status.id}
            className="flex min-w-70 flex-1 flex-col"
          >
            <Column
              status={status}
              onCardClick={onCardClick}
              visibleCardIds={visibleCardIds}
              dragDisabled={dragDisabled}
            />
          </div>
        ))}
      </SortableContext>
    </div>
  );
}
