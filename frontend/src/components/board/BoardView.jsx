// src/components/board/BoardView.jsx
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useState } from "react";
import api from "../../services/api";
import toast from "react-hot-toast";
import Column from "./Column";

export default function BoardView({
  board,
  onCardClick,
  onListAdded,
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
  // h-full (bukan min-h-full): tinggi kolom dikunci setinggi area board.
  // Konten lebih panjang menggulir di dalam kolom, tidak mendorong tombol
  // "Tambah card" keluar layar.
  return (
    <div className="board-surface flex h-full gap-3 sm:gap-4">
      <SortableContext
        items={board.lists.map((l) => l.id)}
        strategy={verticalListSortingStrategy}
      >
        {board.lists.map((list) => (
          <Column
            key={list.id}
            list={list}
            labels={board.labels}
            onCardClick={onCardClick}
            onListUpdated={onListUpdated}
            onListDeleted={onListDeleted}
            onCardAdded={onCardAdded}
            onChecklistAdded={onChecklistAdded}
            onChecklistUpdated={onChecklistUpdated}
            onChecklistRemoved={onChecklistRemoved}
            giteaRepo={giteaRepo}
            visibleCardIds={visibleCardIds}
            dragDisabled={dragDisabled}
          />
        ))}
      </SortableContext>

      <AddList boardId={board.id} onListAdded={onListAdded} />
    </div>
  );
}

function AddList({ boardId, onListAdded }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `add-list-${boardId}`,
    data: { type: "list" },
  });
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);

  const addList = async (event) => {
    event.preventDefault();
    if (!title.trim()) return;

    setAdding(true);
    try {
      const { data } = await api.post("/lists", {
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
      className={`flex w-[80vw] max-w-[19rem] shrink-0 flex-col justify-center rounded-lg border-2 border-dashed transition sm:w-72 sm:max-w-none ${
        isOver
          ? "border-brand-400 bg-brand-50"
          : "border-slate-300 bg-slate-50 text-slate-400"
      }`}
    >
      {showForm ? (
        <form onSubmit={addList} className="p-2">
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nama list..."
            className="input"
          />
          <div className="mt-2 flex gap-1">
            <button
              type="submit"
              disabled={adding}
              className="btn-primary flex-1 text-xs"
            >
              {adding ? "..." : "Tambah"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-ghost text-xs"
            >
              Batal
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="h-12 w-full text-sm"
        >
          + Tambah List
        </button>
      )}
    </div>
  );
}
