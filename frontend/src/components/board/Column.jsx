// src/components/board/Column.jsx
import { useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import CardItem from "./CardItem";
import api from "../../services/api";
import toast from "react-hot-toast";
import { useConfirm } from "../../contexts/ConfirmContext";

export default function Column({
  list,
  labels,
  onCardClick,
  onListUpdated,
  onListDeleted,
  onCardAdded,
  onCardToggledDone,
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
  // Rename inline di header kolom.
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Menu ⋯ di layar kecil — aksi edit/hapus disembunyikan sampai dibuka.
  const [menuOpen, setMenuOpen] = useState(false);
  const titleSavingRef = useRef(false);
  const cancelTitleRef = useRef(false);
  const confirm = useConfirm();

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

  const startEditTitle = () => {
    setMenuOpen(false);
    setTitleDraft(list.title);
    cancelTitleRef.current = false;
    setEditingTitle(true);
  };

  const saveTitle = async () => {
    // Enter dan blur bisa sama-sama memicu save — cukup satu request.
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
      onListUpdated?.(list.id, { title: nextTitle });
      setEditingTitle(false);
    } catch {
      toast.error("Gagal mengganti nama kolom");
    } finally {
      titleSavingRef.current = false;
      setSavingTitle(false);
    }
  };

  const deleteList = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: `Hapus kolom "${list.title}"?`,
      description: `${list.cards.length} card di dalamnya akan ikut terhapus permanen. Tindakan ini tidak bisa dibatalkan.`,
    });
    if (!ok) return;

    setDeleting(true);
    try {
      await api.delete(`/lists/${list.id}`);
      onListDeleted?.(list.id);
      toast.success("Kolom dihapus");
    } catch (err) {
      if (err.response?.status === 403) {
        toast.error(
          "Hanya admin atau owner workspace yang bisa menghapus kolom",
        );
      } else {
        toast.error("Gagal menghapus kolom");
      }
    } finally {
      setDeleting(false);
    }
  };

  // visibleCardIds null = tidak ada filter aktif, semua card ditampilkan.
  const isFiltering = visibleCardIds !== null && visibleCardIds !== undefined;
  const visibleCount = isFiltering
    ? list.cards.filter((c) => visibleCardIds.has(c.id)).length
    : list.cards.length;

  // Progres kolom dihitung dari data card yang sudah ada — tanpa query baru.
  // total 0 dijaga supaya lebar bar 0%, bukan NaN.
  const totalCards = list.cards.length;
  const doneCards = list.cards.filter((card) => card.isDone).length;
  const progressPct = totalCards > 0 ? (doneCards / totalCards) * 100 : 0;

  const actionButtonClass =
    "flex h-10 w-10 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:h-7 sm:w-7";

  return (
    <div className="flex min-h-0 w-[85vw] max-w-[19rem] shrink-0 snap-start flex-col rounded-lg bg-slate-100 md:w-72 md:max-w-none">
      <div className="group flex items-center gap-1.5 px-2.5 pt-2">
        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveTitle();
              } else if (e.key === "Escape") {
                // Jangan simpan lewat onBlur setelah Escape.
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
            className="input min-w-0 flex-1 px-1.5 py-1 text-sm"
          />
        ) : (
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold tracking-tight text-slate-700">
            {list.title}
          </h3>
        )}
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

        <div className="relative shrink-0">
          {/* Mobile: aksi lewat menu ⋯. Desktop: ikon muncul saat hover/fokus. */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            title="Aksi kolom"
            aria-label="Aksi kolom"
            aria-expanded={menuOpen}
            className={`${actionButtonClass} sm:hidden`}
          >
            <MoreHorizontal size={16} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 z-20 w-40 rounded-md border border-slate-200 bg-white p-1 shadow-pop sm:hidden">
              <button
                type="button"
                onClick={startEditTitle}
                className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
              >
                <Pencil size={14} /> Ganti nama
              </button>
              <button
                type="button"
                onClick={deleteList}
                disabled={deleting}
                className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <Trash2 size={14} /> Hapus kolom
              </button>
            </div>
          )}

          <div className="hidden items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 sm:flex">
            <button
              type="button"
              onClick={startEditTitle}
              title="Ganti nama kolom"
              aria-label="Ganti nama kolom"
              className={actionButtonClass}
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={deleteList}
              disabled={deleting}
              title="Hapus kolom"
              aria-label="Hapus kolom"
              className={`${actionButtonClass} disabled:opacity-50`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 px-2.5 pb-1.5 pt-1">
        <div
          className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalCards}
          aria-valuenow={doneCards}
          aria-label={`Progres ${list.title}`}
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
          {doneCards}/{totalCards}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5 transition ${isOver ? "bg-brand-50/60" : ""}`}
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

      <div className="px-2 pb-1.5">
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
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex min-h-10 w-full items-center gap-1 rounded-md px-2 py-2 text-xs text-slate-500 hover:bg-slate-200/60 hover:text-slate-700 sm:min-h-0"
          >
            <Plus size={16} /> Tambah card
          </button>
        )}
      </div>
    </div>
  );
}
