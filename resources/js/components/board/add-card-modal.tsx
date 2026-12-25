"use client";

import * as React from "react";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { BoardStatus, Card } from "@/types";

export function AddCardModal({
  open,
  onClose,
  statuses,
  onCardAdded,
}: {
  open: boolean;
  onClose: () => void;
  statuses: BoardStatus[];
  onCardAdded: (card: Card) => void;
}) {
  const [statusId, setStatusId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const todoStatus = React.useMemo(
    () =>
      statuses.find((status) =>
        ["to do", "todo"].includes(status.title.trim().toLowerCase()),
      ) ?? statuses[0],
    [statuses],
  );

  // Reset form setiap kali modal dibuka; card baru selalu masuk To Do.
  React.useEffect(() => {
    if (!open) return;
    setTitle("");
    setStatusId(todoStatus?.id ?? "");
  }, [open, todoStatus]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !statusId) return;

    setAdding(true);
    try {
      const { data } = await api.post<{ card: Card }>("/cards", {
        statusId,
        title: trimmed,
      });
      onCardAdded(data.card);
      setTitle("");
      onClose();
      toast.success("Fitur ditambahkan");
    } catch {
      toast.error("Gagal menambah fitur");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Tambah fitur" size="sm">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="new-card-status">Status</Label>
          <NativeSelect
            id="new-card-status"
            value={statusId}
            className="w-full text-sm"
            disabled
          >
            {todoStatus ? (
              <option value={todoStatus.id}>{todoStatus.title}</option>
            ) : (
              <option value="">Belum ada status</option>
            )}
          </NativeSelect>
          <p className="mt-1 text-[11px] text-slate-500">
            Fitur baru selalu masuk kolom To Do.
          </p>
        </div>
        <div>
          <Label htmlFor="new-card-title">Judul fitur</Label>
          <Textarea
            id="new-card-title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(event);
              }
            }}
            placeholder="Masukkan judul fitur..."
            className="min-h-20 resize-none"
            rows={3}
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
            disabled={!title.trim() || !statusId}
          >
            Tambah fitur
          </Button>
        </div>
      </form>
    </Modal>
  );
}
