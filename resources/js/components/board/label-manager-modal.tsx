"use client";

import * as React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import type { Label as BoardLabel } from "@/types";

const DEFAULT_COLOR = "#0f766e";
const FORBIDDEN_MESSAGE =
  "Hanya admin atau owner workspace yang bisa mengelola label";

function errorMessage(error: unknown) {
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === 403 ? FORBIDDEN_MESSAGE : "Gagal menyimpan label";
}

export function LabelManagerModal({
  open,
  onClose,
  boardId,
  labels,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  boardId: string;
  labels: BoardLabel[];
  onChanged: () => Promise<void> | void;
}) {
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(DEFAULT_COLOR);
  const confirm = useConfirm();
  const [creating, setCreating] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editColor, setEditColor] = React.useState(DEFAULT_COLOR);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Form tambah/edit tidak dibawa saat modal ditutup lagi.
  React.useEffect(() => {
    if (open) return;
    setName("");
    setColor(DEFAULT_COLOR);
    setEditingId(null);
  }, [open]);

  const createLabel = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      await api.post("/labels", { boardId, name: trimmed, color });
      setName("");
      setColor(DEFAULT_COLOR);
      await onChanged();
      toast.success("Label ditambahkan");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (label: BoardLabel) => {
    setEditingId(label.id);
    setEditName(label.name);
    setEditColor(label.color);
  };

  const saveEdit = async (label: BoardLabel) => {
    const trimmed = editName.trim();
    if (!trimmed) return;

    const patch: { name?: string; color?: string } = {};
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
      await onChanged();
      toast.success("Label diperbarui");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const deleteLabel = async (label: BoardLabel) => {
    if (
      !(await confirm({
        title: `Hapus label "${label.name}"?`,
        description: "Label akan dilepas dari semua card.",
        confirmLabel: "Hapus label",
      }))
    )
      return;

    setDeletingId(label.id);
    try {
      await api.delete(`/labels/${label.id}`);
      if (editingId === label.id) setEditingId(null);
      await onChanged();
      toast.success("Label dihapus");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Kelola label" size="sm">
      <form onSubmit={createLabel} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Label htmlFor="new-label-name">Nama label</Label>
          <Input
            id="new-label-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            placeholder="Nama label"
          />
        </div>
        <Input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label="Warna label baru"
          title="Warna label"
          className="h-9 w-10 shrink-0 cursor-pointer p-0.5"
        />
        <Button
          type="submit"
          size="sm"
          loading={creating}
          disabled={!name.trim()}
          className="shrink-0"
        >
          Tambah
        </Button>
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
                  <Input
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
                    className="h-8 min-w-0 flex-1 px-2 py-1 text-sm"
                  />
                  <Input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    aria-label="Warna label"
                    title="Warna label"
                    className="h-8 w-8 shrink-0 cursor-pointer p-0.5"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => saveEdit(label)}
                    loading={saving}
                  >
                    Simpan
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingId(null)}
                  >
                    Batal
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span
                    className="size-4 shrink-0 rounded"
                    style={{ backgroundColor: label.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                    {label.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => startEdit(label)}
                    title="Ubah label"
                    aria-label={`Ubah label ${label.name}`}
                    className="size-8 text-slate-400 [&_svg]:size-3.5"
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteLabel(label)}
                    disabled={deletingId === label.id}
                    title="Hapus label"
                    aria-label={`Hapus label ${label.name}`}
                    className="size-8 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
