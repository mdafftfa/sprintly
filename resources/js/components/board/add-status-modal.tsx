"use client";

import * as React from "react";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import type { BoardStatus } from "@/types";

export function AddStatusModal({
  open,
  onClose,
  boardId,
  onStatusAdded,
}: {
  open: boolean;
  onClose: () => void;
  boardId: string;
  onStatusAdded: (status: BoardStatus) => void;
}) {
  const [title, setTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  // Form tidak dibawa saat modal ditutup lagi.
  React.useEffect(() => {
    if (!open) setTitle("");
  }, [open]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    setAdding(true);
    try {
      const { data } = await api.post<{ status: BoardStatus }>("/statuses", {
        boardId,
        title: trimmed,
      });
      onStatusAdded(data.status);
      setTitle("");
      onClose();
      toast.success("Status ditambahkan");
    } catch {
      toast.error("Gagal menambah status");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Tambah status" size="sm">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="new-status-title">Nama status</Label>
          <Input
            id="new-status-title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Contoh: In Review"
            maxLength={100}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            size="sm"
            loading={adding}
            disabled={!title.trim()}
          >
            Tambah status
          </Button>
        </div>
      </form>
    </Modal>
  );
}
