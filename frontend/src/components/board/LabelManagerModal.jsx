// src/components/board/LabelManagerModal.jsx
import { useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import api from "../../services/api";
import toast from "react-hot-toast";
import Modal from "../ui/Modal";
import { useConfirm } from "../../contexts/ConfirmContext";

const DEFAULT_COLOR = "#0f766e";
const FORBIDDEN_MESSAGE =
  "Hanya admin atau owner workspace yang bisa mengelola label";

function errorMessage(err) {
  return err.response?.status === 403 ? FORBIDDEN_MESSAGE : "Gagal menyimpan label";
}

export default function LabelManagerModal({
  open,
  onClose,
  boardId,
  labels,
  onChanged,
}) {
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState(DEFAULT_COLOR);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Form tambah/edit tidak dibawa saat modal ditutup lagi.
  useEffect(() => {
    if (open) return;
    setName("");
    setColor(DEFAULT_COLOR);
    setEditingId(null);
  }, [open]);

  const createLabel = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      await api.post("/labels", { boardId, name: trimmed, color });
      setName("");
      setColor(DEFAULT_COLOR);
      await onChanged?.();
      toast.success("Label ditambahkan");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (label) => {
    setEditingId(label.id);
    setEditName(label.name);
    setEditColor(label.color);
  };

  const saveEdit = async (label) => {
    const trimmed = editName.trim();
    // Nama kosong = tidak ada perubahan yang dikirim.
    if (!trimmed) return;

    // Kirim field yang berubah saja.
    const patch = {};
    if (trimmed !== label.name) patch.name = trimmed;
    if (editColor !== label.color) patch.color = editColor;
    if (Object.keys(patch).length === 0) {
      setEditingId(null);
      return;
    }

    setSaving(true);
    try {
      await api.patch(`/labels/${label.id}`, patch);
      setEditingId(null);
      await onChanged?.();
      toast.success("Label diperbarui");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteLabel = async (label) => {
    const ok = await confirm({
      title: `Hapus label "${label.name}"?`,
      description: "Label akan dilepas dari semua card.",
    });
    if (!ok) return;

    setDeletingId(label.id);
    try {
      await api.delete(`/labels/${label.id}`);
      if (editingId === label.id) setEditingId(null);
      await onChanged?.();
      toast.success("Label dihapus");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Kelola label" size="sm">
      <form onSubmit={createLabel} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="new-label-name">
            Nama label
          </label>
          <input
            id="new-label-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            placeholder="Nama label"
            className="input"
          />
        </div>
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label="Warna label baru"
          title="Warna label"
          className="h-10 w-10 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
        />
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className="btn-primary shrink-0 text-xs"
        >
          {creating ? "..." : "Tambah"}
        </button>
      </form>

      <div className="mt-4 space-y-2">
        {labels.length === 0 ? (
          <p className="text-sm text-slate-400">
            Belum ada label. Buat label pertama di atas.
          </p>
        ) : (
          labels.map((label) => (
            <div
              key={label.id}
              className="rounded-md border border-slate-200 p-2"
            >
              {editingId === label.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        saveEdit(label);
                      } else if (e.key === "Escape") {
                        setEditingId(null);
                      }
                    }}
                    maxLength={50}
                    aria-label="Nama label"
                    className="input min-w-0 flex-1 px-2 py-1 text-sm"
                  />
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    aria-label="Warna label"
                    title="Warna label"
                    className="h-8 w-8 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
                  />
                  <button
                    type="button"
                    onClick={() => saveEdit(label)}
                    disabled={saving}
                    className="btn-primary px-2 py-1 text-xs"
                  >
                    {saving ? "..." : "Simpan"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="btn-ghost px-2 py-1 text-xs"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 shrink-0 rounded"
                    style={{ backgroundColor: label.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                    {label.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(label)}
                    title="Ubah label"
                    aria-label={`Ubah label ${label.name}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLabel(label)}
                    disabled={deletingId === label.id}
                    title="Hapus label"
                    aria-label={`Hapus label ${label.name}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
