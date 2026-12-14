"use client";

import * as React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { CardItem } from "@/components/board/card-item";
import type { BoardStatus, Card } from "@/types";

export function Column({
  status,
  onCardClick,
  visibleCardIds,
  dragDisabled,
}: {
  status: BoardStatus;
  onCardClick: (card: Card) => void;
  visibleCardIds: Set<string> | null;
  dragDisabled: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: status.id,
    data: { type: "status" },
  });

  // visibleCardIds null = tidak ada filter aktif, semua card ditampilkan.
  const isFiltering = visibleCardIds !== null && visibleCardIds !== undefined;
  const visibleCount = isFiltering
    ? status.cards.filter((c) => visibleCardIds.has(c.id)).length
    : status.cards.length;

  const totalCards = status.cards.length;

  return (
    <div className="flex h-full w-full flex-col rounded-2xl border border-border bg-white shadow-[0_4px_14px_-10px_rgba(26,10,46,0.35)]">
      <header className="rounded-t-2xl border-b border-brand-100 bg-brand-50/80">
        <div className="flex items-center gap-1 px-3.5 pt-3 pb-1">
          <span
            className="size-2 shrink-0 rounded-full bg-brand-500"
            aria-hidden="true"
          />
          <h3 className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold tracking-tight text-slate-800">
            {status.title}
          </h3>
          <span
            className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-white px-1.5 font-mono text-[10px] leading-none font-semibold tabular-nums text-slate-600 ring-1 ring-border/70"
            title={
              isFiltering
                ? `${visibleCount} dari ${status.cards.length} card cocok filter`
                : `${status.cards.length} card`
            }
          >
            {isFiltering
              ? `${visibleCount}/${status.cards.length}`
              : status.cards.length}
          </span>
        </div>
      </header>

      <div
        ref={setNodeRef}
        className={`flex flex-1 flex-col gap-2 overflow-y-auto px-2 py-2 transition ${
          isOver ? "bg-brand-50/60" : "bg-white"
        }`}
      >
        {/* items tetap array LENGKAP (bukan cuma yang kelihatan) supaya index
            drag-and-drop selalu konsisten dengan data asli di board.statuses */}
        <SortableContext
          items={status.cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {status.cards.map((card) => {
            if (isFiltering && !visibleCardIds.has(card.id)) return null;
            return (
              <CardItem
                key={card.id}
                card={card}
                onClick={() => onCardClick(card)}
                dragDisabled={dragDisabled}
              />
            );
          })}
        </SortableContext>

        {isFiltering && visibleCount === 0 && (
          <p className="py-4 text-center text-xs text-slate-400">
            Tidak ada card yang cocok filter
          </p>
        )}
      </div>

    </div>
  );
}
