"use client";

import * as React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Column } from "@/components/board/column";
import type { Board, BoardList, Card } from "@/types";

export function BoardView({
  board,
  onCardClick,
  onListAdded,
  onCardAdded,
  onCardToggledDone,
  onListUpdated,
  onListDeleted,
  visibleCardIds,
  dragDisabled,
}: {
  board: Board;
  onCardClick: (card: Card) => void;
  onListAdded: (list: BoardList) => void;
  onCardAdded: (card: Card) => void;
  onCardToggledDone: (card: Card, nextDone: boolean) => void;
  onListUpdated: (listId: string, patch: Partial<BoardList>) => void;
  onListDeleted: (listId: string) => void;
  visibleCardIds: Set<string> | null;
  dragDisabled: boolean;
}) {
  return (
    <div
      className="flex h-full gap-4"
      style={{ minHeight: "calc(100vh - 220px)" }}
    >
      <SortableContext
        items={board.lists.map((l) => l.id)}
        strategy={verticalListSortingStrategy}
      >
        {board.lists.map((list) => (
          <Column
            key={list.id}
            list={list}
            onCardClick={onCardClick}
            onCardAdded={onCardAdded}
            onCardToggledDone={onCardToggledDone}
            onListUpdated={onListUpdated}
            onListDeleted={onListDeleted}
            visibleCardIds={visibleCardIds}
            dragDisabled={dragDisabled}
          />
        ))}
      </SortableContext>

      <AddList boardId={board.id} onListAdded={onListAdded} />
    </div>
  );
}

function AddList({
  boardId,
  onListAdded,
}: {
  boardId: string;
  onListAdded: (list: BoardList) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `add-list-${boardId}`,
    data: { type: "list" },
  });
  const [showForm, setShowForm] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const addList = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;

    setAdding(true);
    try {
      const { data } = await api.post<{ list: BoardList }>("/lists", {
        boardId,
        title: title.trim(),
      });
      onListAdded(data.list);
      setTitle("");
      setShowForm(false);
      toast.success("List ditambahkan");
    } catch {
      toast.error("Gagal menambah list");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={`flex w-[17.5rem] shrink-0 flex-col justify-center rounded-xl border border-dashed transition ${
        isOver
          ? "border-brand-400 bg-brand-50"
          : "border-slate-300 bg-card/40 text-slate-400"
      }`}
    >
      {showForm ? (
        <form onSubmit={addList} className="p-2">
          <Input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nama list..."
          />
          <div className="mt-2 flex gap-1">
            <Button type="submit" size="sm" loading={adding} className="flex-1">
              Tambah
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="ghost"
          onClick={() => setShowForm(true)}
          className="h-14 w-full text-sm font-medium text-slate-500 hover:bg-transparent hover:text-brand-700"
        >
          + Tambah list
        </Button>
      )}
    </div>
  );
}
