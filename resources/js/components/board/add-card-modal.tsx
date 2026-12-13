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
  defaultStatusId,
  onCardAdded,
}: {
  open: boolean;
  onClose: () => void;
  statuses: BoardStatus[];
  defaultStatusId?: string;
  onCardAdded: (card: Card) => void;
}) {
  const [statusId, setStatusId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  // Reset form setiap kali modal dibuka; status default mengikuti kolom terpilih.
  React.useEffect(() => {
    if (!open) return;
    setTitle("");
    setStatusId(defaultStatusId ?? statuses[0]?.id ?? "");
  }, [open, defaultStatusId, statuses]);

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
      toast.success("Card ditambahkan");
    } catch {
      toast.error("Gagal menambah card");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Tambah card" size="sm">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="new-card-status">Status</Label>
          <NativeSelect
            id="new-card-status"
            value={statusId}
            onChange={(event) => setStatusId(event.target.value)}
            className="w-full text-sm"
            disabled={statuses.length === 0}
          >
            {statuses.length === 0 ? (
              <option value="">Belum ada status</option>
            ) : (
              statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.title}
                </option>
              ))
            )}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="new-card-title">Judul card</Label>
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
            placeholder="Masukkan judul card..."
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
            Tambah card
          </Button>
        </div>
      </form>
    </Modal>
  );
}
