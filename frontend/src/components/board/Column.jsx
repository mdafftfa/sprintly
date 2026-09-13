// src/components/board/Column.jsx
import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import CardItem from "./CardItem";
import ListChecklist from "./ListChecklist";
import api from "../../services/api";
import toast from "react-hot-toast";

export default function Column({
  list,
  labels,
  onCardClick,
  onCardAdded,
  onChecklistAdded,
  onChecklistUpdated,
  onChecklistRemoved,
  giteaRepo,
  visibleCardIds,
  dragDisabled,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: list.id,
    data: { type: "list" },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);

  const addCard = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      const { data } = await api.post("/cards", {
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

  // visibleCardIds null = tidak ada filter aktif, semua card ditampilkan.
  const isFiltering = visibleCardIds !== null && visibleCardIds !== undefined;
  const visibleCount = isFiltering
    ? list.cards.filter((c) => visibleCardIds.has(c.id)).length
    : list.cards.length;

  return (
    <div className="flex w-[80vw] max-w-[19rem] shrink-0 flex-col rounded-lg bg-slate-100 sm:w-72 sm:max-w-none">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <h3 className="min-w-0 truncate text-sm font-semibold text-slate-700">
          {list.title}
        </h3>
        <span
          className="shrink-0 text-xs text-slate-400"
          title={
            isFiltering
              ? "Card yang cocok filter / total card di kolom ini"
              : "Jumlah card di kolom ini"
          }
        >
          {isFiltering
            ? `${visibleCount}/${list.cards.length} card`
            : `${list.cards.length} card`}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 transition ${isOver ? "bg-brand-50/50" : ""}`}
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
                labels={labels}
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

        <ListChecklist
          listId={list.id}
          items={list.checklistItems || []}
          giteaRepo={giteaRepo}
          onAdded={(item) => onChecklistAdded?.(list.id, item)}
          onUpdated={(item) => onChecklistUpdated?.(list.id, item)}
          onRemoved={(itemId) => onChecklistRemoved?.(list.id, itemId)}
        />
      </div>

      <div className="p-2">
        {showAdd ? (
          <form onSubmit={addCard}>
            <textarea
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
              className="input resize-none"
              rows={2}
            />
            <div className="mt-1 flex gap-1">
              <button
                type="submit"
                disabled={adding}
                className="btn-primary flex-1 text-xs"
              >
                {adding ? "..." : "Tambah"}
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="btn-ghost text-xs"
              >
                ✕
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setShowAdd(true)}
            className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-200"
          >
            <Plus size={14} /> Tambah card
          </button>
        )}
      </div>
    </div>
  );
}
