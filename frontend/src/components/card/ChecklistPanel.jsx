// src/components/card/ChecklistPanel.jsx
import { useState } from "react";
import { Plus, X, CheckSquare } from "lucide-react";
import api from "../../services/api";
import toast from "react-hot-toast";

export default function ChecklistPanel({ cardId, items = [], onReload }) {
  const [newContent, setNewContent] = useState("");
  const [adding, setAdding] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const total = items.length;
  const done = items.filter((i) => i.isDone).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  const addItem = async (e) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      await api.post(`/cards/${cardId}/checklist`, {
        content: newContent.trim(),
      });
      setNewContent("");
      onReload?.();
    } catch {
      toast.error("Gagal menambah item checklist");
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (item) => {
    setTogglingId(item.id);
    try {
      await api.patch(`/cards/${cardId}/checklist/${item.id}`, {
        isDone: !item.isDone,
      });
      onReload?.();
    } catch {
      toast.error("Gagal update item");
    } finally {
      setTogglingId(null);
    }
  };

  const removeItem = async (itemId) => {
    setRemovingId(itemId);
    try {
      await api.delete(`/cards/${cardId}/checklist/${itemId}`);
      onReload?.();
    } catch {
      toast.error("Gagal menghapus item");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <CheckSquare size={16} /> Checklist
        </p>
        {total > 0 && (
          <span className="text-xs text-slate-400">
            {done}/{total} selesai
          </span>
        )}
      </div>

      {total > 0 && (
        <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="mb-2 space-y-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="group flex items-center gap-2 rounded px-1.5 py-1 hover:bg-slate-50"
          >
            <input
              type="checkbox"
              checked={item.isDone}
              disabled={togglingId === item.id}
              onChange={() => toggleItem(item)}
              className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span
              className={`min-w-0 flex-1 break-words text-sm ${item.isDone ? "text-slate-400 line-through" : "text-slate-700"}`}
            >
              {item.content}
            </span>
            <button
              onClick={() => removeItem(item.id)}
              disabled={removingId === item.id}
              title="Hapus item"
              className="shrink-0 p-1.5 opacity-60 text-slate-400 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={addItem} className="flex gap-2">
        <input
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Tambah item checklist..."
          className="input flex-1 text-sm"
        />
        <button
          type="submit"
          disabled={adding || !newContent.trim()}
          className="btn-ghost shrink-0 px-2.5"
        >
          <Plus size={16} />
        </button>
      </form>
    </div>
  );
}
