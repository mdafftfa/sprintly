"use client";

import * as React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { CardItem } from "@/components/board/card-item";
import type { BoardList, Card } from "@/types";

export function Column({
  list,
  onCardClick,
  onCardAdded,
  onCardToggledDone,
  onListUpdated,
  onListDeleted,
  visibleCardIds,
  dragDisabled,
}: {
  list: BoardList;
  onCardClick: (card: Card) => void;
  onCardAdded: (card: Card) => void;
  onCardToggledDone: (card: Card, nextDone: boolean) => void;
  onListUpdated: (listId: string, patch: Partial<BoardList>) => void;
  onListDeleted: (listId: string) => void;
  visibleCardIds: Set<string> | null;
  dragDisabled: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: list.id,
    data: { type: "list" },
  });
  const [showAdd, setShowAdd] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  // Rename inline di header kolom.
  const [editingTitle, setEditingTitle] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState("");
  const [savingTitle, setSavingTitle] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const titleSavingRef = React.useRef(false);
  const cancelTitleRef = React.useRef(false);

  const addCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      const { data } = await api.post<{ card: Card }>("/cards", {
        listId: list.id,
        title: newTitle.trim(),
      });
      onCardAdded?.(data.card);
      setNewTitle("");
      setShowAdd(false);
      toast.success("Card ditambahkan");
    } catch {
      toast.error("Gagal menambah card");
    } finally {
      setAdding(false);
    }
  };

  const startEditTitle = () => {
    setTitleDraft(list.title);
    cancelTitleRef.current = false;
    setEditingTitle(true);
  };

  const saveTitle = async () => {
    if (titleSavingRef.current) return;
    const nextTitle = titleDraft.trim();
    if (!nextTitle || nextTitle === list.title) {
      setEditingTitle(false);
      return;
    }

    titleSavingRef.current = true;
    setSavingTitle(true);
    try {
      await api.patch(`/lists/${list.id}`, { title: nextTitle });
      onListUpdated(list.id, { title: nextTitle });
      setEditingTitle(false);
    } catch {
      toast.error("Gagal mengganti nama kolom");
    } finally {
      titleSavingRef.current = false;
      setSavingTitle(false);
    }
  };

  const deleteList = async () => {
    const ok = confirm(
      `Hapus kolom "${list.title}"? ${list.cards.length} card di dalamnya akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.`,
    );
    if (!ok) return;

    setDeleting(true);
    try {
      await api.delete(`/lists/${list.id}`);
      onListDeleted(list.id);
      toast.success("Kolom dihapus");
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      toast.error(
        status === 403
          ? "Hanya admin atau owner workspace yang bisa menghapus kolom"
          : "Gagal menghapus kolom",
      );
    } finally {
      setDeleting(false);
    }
  };

  // visibleCardIds null = tidak ada filter aktif, semua card ditampilkan.
  const isFiltering = visibleCardIds !== null && visibleCardIds !== undefined;
  const visibleCount = isFiltering
    ? list.cards.filter((c) => visibleCardIds.has(c.id)).length
    : list.cards.length;

  const totalCards = list.cards.length;
  const doneCards = list.cards.filter((card) => card.isDone).length;
  const progressPct = totalCards > 0 ? (doneCards / totalCards) * 100 : 0;

  return (
    <div className="flex w-[17.5rem] shrink-0 flex-col rounded-2xl border border-border bg-paper/80">
      <div className="group flex items-center gap-1 px-3.5 pt-3 pb-1">
        {editingTitle ? (
          <Input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveTitle();
              } else if (e.key === "Escape") {
                cancelTitleRef.current = true;
                setEditingTitle(false);
              }
            }}
            onBlur={() => {
              if (cancelTitleRef.current) {
                cancelTitleRef.current = false;
                return;
              }
              saveTitle();
            }}
            disabled={savingTitle}
            aria-label="Nama kolom"
            className="h-7 flex-1 px-1.5 py-1 text-sm"
          />
        ) : (
          <h3 className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold tracking-tight text-slate-800">
            {list.title}
          </h3>
        )}
        <span className="shrink-0 rounded-full bg-white/70 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-500 ring-1 ring-border/70">
          {isFiltering ? `${visibleCount}/${list.cards.length}` : list.cards.length}
        </span>

        <div className="flex shrink-0 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={startEditTitle}
            title="Ganti nama kolom"
            aria-label="Ganti nama kolom"
            className="size-6 text-slate-400 hover:text-slate-700 [&_svg]:size-3.5"
          >
            <Pencil size={14} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={deleteList}
            disabled={deleting}
            title="Hapus kolom"
            aria-label="Hapus kolom"
            className="size-6 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3.5 pb-2.5">
        <Progress
          value={progressPct}
          aria-label={`Progres ${list.title}`}
          className="h-1"
        />
        <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-500">
          {doneCards}/{totalCards}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 transition ${
          isOver ? "bg-brand-50/60" : ""
        }`}
      >
        {/* items tetap array LENGKAP (bukan cuma yang kelihatan) supaya index
            drag-and-drop selalu konsisten dengan data asli di board.lists */}
        <SortableContext
          items={list.cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {list.cards.map((card) => {
            if (isFiltering && !visibleCardIds.has(card.id)) return null;
            return (
              <CardItem
                key={card.id}
                card={card}
                onClick={() => onCardClick(card)}
                onToggleDone={onCardToggledDone}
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

      <div className="p-2">
        {showAdd ? (
          <form onSubmit={addCard}>
            <Textarea
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  addCard(e);
                }
              }}
              placeholder="Masukkan judul card..."
              className="min-h-16 resize-none"
              rows={2}
            />
            <div className="mt-1 flex gap-1">
              <Button type="submit" size="sm" loading={adding} className="flex-1">
                Tambah
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAdd(false)}
              >
                ✕
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAdd(true)}
            className="w-full justify-start gap-1 rounded-lg text-[13px] text-slate-500 hover:bg-white hover:text-brand-700 [&_svg]:size-3.5"
          >
            <Plus size={14} /> Tambah card
          </Button>
        )}
      </div>
    </div>
  );
}
