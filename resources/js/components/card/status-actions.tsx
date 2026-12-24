"use client";

import * as React from "react";
import { router } from "@inertiajs/react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  findStatusByStage,
  taskStage,
  type TaskStage,
} from "@/lib/task-stage";
import { Button } from "@/components/ui/button";
import type { Board, Card } from "@/types";

/**
 * Pengajuan perubahan status dari halaman card (menggantikan drag & drop di
 * board). Gate review Gitea tetap berlaku dan pesan error API ditampilkan.
 */
export function CardStatusActions({
  card,
  board,
  onUpdated,
  className,
}: {
  card: Card;
  board: Board | null;
  onUpdated?: () => void;
  className?: string;
}) {
  const [busy, setBusy] = React.useState(false);
  const stage = taskStage(card.status?.title);
  const checklistItems = card.checklistItems ?? [];
  const hasChecklist = checklistItems.length > 0;
  const hasCommitLink = checklistItems.some(
    (item) => (item.refs?.length ?? 0) > 0,
  );
  const hasPrLink = (card.giteaLinks?.length ?? 0) > 0;
  const canStartWork = hasChecklist;
  const canSubmitReview = hasCommitLink || hasPrLink;
  const blockedHint =
    stage === "todo" && !canStartWork
      ? "Tambahkan minimal 1 checklist sebelum mulai mengerjakan."
      : stage === "progress" && !canSubmitReview
        ? "Tautkan minimal 1 checklist ke commit Gitea atau tautkan card ke PR/issue Gitea sebelum mengajukan Review / Testing."
        : null;

  const moveTo = async (targetStage: TaskStage, label: string) => {
    const status = findStatusByStage(board?.statuses, targetStage);

    if (!status) {
      toast.error(`Status ${label} tidak ditemukan di board ini.`);
      return;
    }

    setBusy(true);

    try {
      await api.patch(`/cards/${card.id}`, { statusId: status.id });
      toast.success(`Status diubah ke ${status.title}`);

      // Setelah status berhasil diubah, kembali ke board agar perubahan
      // langsung terlihat di kolomnya.
      const boardId = board?.id ?? card.status?.boardId;

      if (boardId) {
        router.visit(`/board/${boardId}`);
      } else {
        onUpdated?.();
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengubah status"));
    } finally {
      setBusy(false);
    }
  };

  const todo = findStatusByStage(board?.statuses, "todo");
  const progress = findStatusByStage(board?.statuses, "progress");
  const review = findStatusByStage(board?.statuses, "review");
  const done = findStatusByStage(board?.statuses, "done");

  const actions: React.ReactNode[] = [];

  if (stage === "todo" && progress) {
    actions.push(
      <Button
        key="start"
        type="button"
        size="lg"
        variant="success"
        disabled={busy || !canStartWork}
        title={!canStartWork ? "Tambahkan minimal 1 checklist terlebih dahulu" : undefined}
        onClick={() => void moveTo("progress", progress.title)}
        className="min-w-36 gap-2"
      >
        Mulai kerjakan <ArrowRight size={13} />
      </Button>,
    );
  }

  if (stage === "progress") {
    if (todo) {
      actions.push(
        <Button
          key="back-todo"
          type="button"
          size="lg"
          variant="secondary"
          disabled={busy}
          onClick={() => void moveTo("todo", todo.title)}
          className="min-w-36 gap-2"
        >
          <RotateCcw size={13} /> {todo.title}
        </Button>,
      );
    }
    if (review) {
      actions.push(
        <Button
          key="review"
          type="button"
          size="lg"
          variant="success"
          disabled={busy || !canSubmitReview}
          title={
            !canSubmitReview
              ? "Tautkan minimal 1 checklist ke commit Gitea atau tautkan card ke PR/issue Gitea"
              : undefined
          }
          onClick={() => void moveTo("review", review.title)}
          className="min-w-36 gap-2"
        >
          Ajukan ke {review.title} <ArrowRight size={13} />
        </Button>,
      );
    }
  }

  if (stage === "review") {
    if (progress) {
      actions.push(
        <Button
          key="back-progress"
          type="button"
          size="lg"
          variant="secondary"
          disabled={busy}
          onClick={() => void moveTo("progress", progress.title)}
          className="min-w-36 gap-2"
        >
          <RotateCcw size={13} /> Kembalikan ke {progress.title}
        </Button>,
      );
    }
    if (done) {
      actions.push(
        <Button
          key="done"
          type="button"
          size="lg"
          variant="success"
          disabled={busy}
          onClick={() => void moveTo("done", done.title)}
          className="min-w-36 gap-2"
        >
          Selesaikan ({done.title}) <ArrowRight size={13} />
        </Button>,
      );
    }
  }

  if (stage === "done" && progress) {
    actions.push(
      <Button
        key="reopen"
        type="button"
        size="lg"
        variant="secondary"
        disabled={busy}
        onClick={() => void moveTo("progress", progress.title)}
        className="min-w-36 gap-2"
      >
        <RotateCcw size={13} /> Buka kembali ({progress.title})
      </Button>,
    );
  }

  return (
    <div className={cn("mt-4 flex flex-col items-end gap-2", className)}>
      {blockedHint ? (
        <p className="text-right text-[11px] text-slate-500">{blockedHint}</p>
      ) : null}
      {actions.length > 0 ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
