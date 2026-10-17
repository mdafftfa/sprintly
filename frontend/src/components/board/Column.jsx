// src/components/board/Column.jsx
import { useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ChevronDown,
  GitCommit,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import CardItem from "./CardItem";
import ListChecklist from "./ListChecklist";
import ListPushTracker from "./ListPushTracker";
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
  // Rename inline di header kolom.
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const titleSavingRef = useRef(false);
  const cancelTitleRef = useRef(false);
  const confirm = useConfirm();
  // Panel bantu di bawah card: null | "checklist" | "push"
  const [activePanel, setActivePanel] = useState(null);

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

  const checklistItems = list.checklistItems || [];
  const doneCount = checklistItems.filter((i) => i.isDone).length;
  const linkedCount = checklistItems.filter((i) => i.giteaIssueId).length;

  const togglePanel = (panel) =>
    setActivePanel((current) => (current === panel ? null : panel));

  // Setelah panel dibuka, gulirkan area kolom sampai panel kelihatan —
  // user tidak perlu scroll manual dulu.
  const panelRef = useRef(null);
  useEffect(() => {
    if (activePanel && panelRef.current) {
      panelRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [activePanel]);

  return (
    <div className="flex min-h-0 w-[80vw] max-w-[19rem] shrink-0 flex-col rounded-lg bg-slate-100 sm:w-72 sm:max-w-none">
      <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1">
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

        <button
          type="button"
          onClick={startEditTitle}
          title="Ganti nama kolom"
          aria-label="Ganti nama kolom"
          className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
        >
          <Pencil size={12} />
        </button>

        <button
          type="button"
          onClick={deleteList}
          disabled={deleting}
          title="Hapus kolom"
          aria-label="Hapus kolom"
          className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-red-600 disabled:opacity-50"
        >
          <Trash2 size={12} />
        </button>

        {/* Ikon checklist kolom — chevron menandai panel terbuka */}
        <button
          type="button"
          onClick={() => togglePanel("checklist")}
          title="Checklist kolom (kriteria selesai tahap ini)"
          aria-label="Checklist kolom"
          aria-expanded={activePanel === "checklist"}
          className={`flex shrink-0 items-center gap-0.5 rounded p-1 transition ${
            activePanel === "checklist"
              ? "bg-brand-100 text-brand-700"
              : "text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          }`}
        >
          <ListChecks size={16} />
          <ChevronDown
            size={16}
            className={`transition-transform ${activePanel === "checklist" ? "" : "rotate-[-90deg]"}`}
          />
        </button>

        {/* Ikon push tracker — hanya kalau ada item bertaut issue */}
        {linkedCount > 0 && (
          <button
            type="button"
            onClick={() => togglePanel("push")}
            title="Push tracker: commit/PR yang menyebut issue kolom ini"
            aria-label="Push tracker kolom"
            aria-expanded={activePanel === "push"}
            className={`flex shrink-0 items-center gap-0.5 rounded p-1 transition ${
              activePanel === "push"
                ? "bg-brand-100 text-brand-700"
                : "text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            }`}
          >
            <GitCommit size={16} />
            <ChevronDown
              size={16}
              className={`transition-transform ${activePanel === "push" ? "" : "rotate-[-90deg]"}`}
            />
          </button>
        )}
      </div>

      <div
        ref={setNodeRef}
        className={`min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5 transition ${isOver ? "bg-brand-50/50" : ""}`}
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

        {activePanel === "checklist" && (
          <div ref={panelRef} className="mt-1">
            <ListChecklist
              listId={list.id}
              items={checklistItems}
              giteaRepo={giteaRepo}
              onAdded={(item) => onChecklistAdded?.(list.id, item)}
              onUpdated={(item) => onChecklistUpdated?.(list.id, item)}
              onRemoved={(itemId) => onChecklistRemoved?.(list.id, itemId)}
            />
          </div>
        )}

        {activePanel === "push" && linkedCount > 0 && (
          <div ref={panelRef} className="mt-1">
            <ListPushTracker listId={list.id} />
          </div>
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
            onClick={() => setShowAdd(true)}
            className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-200"
          >
            <Plus size={16} /> Tambah card
          </button>
        )}
      </div>
    </div>
  );
}
