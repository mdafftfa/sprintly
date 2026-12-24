"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ArchiveRestore, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import type { ArchivedBoard, ArchivedCard, Workspace } from "@/types";

function relativeTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatDistanceToNow(date, { addSuffix: true, locale: idLocale });
}

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export function ArchiveModal({
  open,
  workspace,
  canManage,
  onClose,
  onChanged,
  variant = "modal",
}: {
  open: boolean;
  workspace: Workspace | null;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
  variant?: "modal" | "page";
}) {
  const [archive, setArchive] = React.useState<{
    boards: ArchivedBoard[];
    cards: ArchivedCard[];
  }>({ boards: [], cards: [] });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const confirm = useConfirm();

  const load = React.useCallback(async () => {
    if (!workspace) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{
        boards?: ArchivedBoard[];
        cards?: ArchivedCard[];
      }>(`/workspaces/${workspace.id}/archive`);
      setArchive({ boards: data.boards || [], cards: data.cards || [] });
    } catch (err) {
      setError(apiErrorMessage(err, "Gagal memuat arsip"));
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  React.useEffect(() => {
    if (open) load();
  }, [open, load]);

  const restoreBoard = async (board: ArchivedBoard) => {
    setBusyKey(`board-${board.id}`);
    try {
      await api.post(`/boards/${board.id}/restore`);
      toast.success("Board dipulihkan");
      await load();
      onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memulihkan board"));
    } finally {
      setBusyKey(null);
    }
  };

  const restoreCard = async (card: ArchivedCard) => {
    setBusyKey(`card-${card.id}`);
    try {
      await api.post(`/cards/${card.id}/restore`);
      toast.success("Card dipulihkan");
      await load();
      onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memulihkan card"));
    } finally {
      setBusyKey(null);
    }
  };

  const purgeBoard = async (board: ArchivedBoard) => {
    const statuses = board._count?.statuses || 0;
    if (
      !(await confirm({
        title: `Hapus permanen board "${board.title}"?`,
        description: `${plural(
          statuses,
          "kolom",
          "kolom",
        )} beserta card dan riwayatnya akan dihapus selamanya. Tindakan ini tidak bisa dibatalkan.`,
        confirmLabel: "Hapus permanen",
      }))
    )
      return;

    setBusyKey(`board-${board.id}`);
    try {
      await api.delete(`/boards/${board.id}`, { params: { permanent: true } });
      toast.success("Board dihapus permanen");
      await load();
      onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghapus board"));
    } finally {
      setBusyKey(null);
    }
  };

  const purgeCard = async (card: ArchivedCard) => {
    if (
      !(await confirm({
        title: `Hapus permanen card "${card.title}"?`,
        description:
          "Komentar, checklist, dan tautan issue-nya ikut terhapus dan tidak bisa dikembalikan.",
        confirmLabel: "Hapus permanen",
      }))
    )
      return;

    setBusyKey(`card-${card.id}`);
    try {
      await api.delete(`/cards/${card.id}`, { params: { permanent: true } });
      toast.success("Card dihapus permanen");
      await load();
      onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghapus card"));
    } finally {
      setBusyKey(null);
    }
  };

  const total = archive.boards.length + archive.cards.length;

  const content = (
    <>
      <p className="text-sm text-slate-500">
        Board dan card yang dihapus dari dashboard tersimpan di sini. Pulihkan
        kalau masih dibutuhkan, atau hapus permanen untuk membersihkannya.
      </p>

      {loading ? (
        <Spinner size="md" className="py-8" />
      ) : error ? (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="text-slate-700">{error}</p>
          <Button variant="secondary" className="mt-2" onClick={load}>
            Coba lagi
          </Button>
        </div>
      ) : total === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-slate-200 px-3 py-8 text-center text-sm text-slate-400">
          Arsip masih kosong.
        </p>
      ) : (
        <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          {archive.boards.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                Board ({archive.boards.length})
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {archive.boards.map((board) => {
                  const busy = busyKey === `board-${board.id}`;
                  return (
                    <li
                      key={board.id}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <span
                        className="mt-1 h-8 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: board.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {board.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {plural(board._count?.statuses || 0, "kolom", "kolom")} ·
                          diarsipkan {relativeTime(board.archivedAt)}
                        </p>
                      </div>
                      {canManage ? (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => restoreBoard(board)}
                            disabled={busy}
                            title="Pulihkan board"
                            aria-label={`Pulihkan board ${board.title}`}
                            className="size-8 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 [&_svg]:size-3.5"
                          >
                            <ArchiveRestore size={16} />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => purgeBoard(board)}
                            disabled={busy}
                            title="Hapus permanen"
                            aria-label={`Hapus permanen board ${board.title}`}
                            className="size-8 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {!canManage && (
                <p className="mt-1 px-1 text-[11px] text-slate-400">
                  Hanya admin/owner workspace yang bisa memulihkan board.
                </p>
              )}
            </section>
          )}

          {archive.cards.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                Card ({archive.cards.length})
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {archive.cards.map((card) => {
                  const busy = busyKey === `card-${card.id}`;
                  return (
                    <li
                      key={card.id}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {card.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {card.status?.board?.title || "Board"} ·{" "}
                          {card.status?.title || "Status"} · diarsipkan{" "}
                          {relativeTime(card.archivedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => restoreCard(card)}
                          disabled={busy}
                          title="Pulihkan card"
                          aria-label={`Pulihkan card ${card.title}`}
                          className="size-8 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 [&_svg]:size-3.5"
                        >
                          <ArchiveRestore size={16} />
                        </Button>
                        {card.canDelete && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => purgeCard(card)}
                            disabled={busy}
                            title="Hapus permanen"
                            aria-label={`Hapus permanen card ${card.title}`}
                            className="size-8 text-slate-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                          >
                            <Trash2 size={16} />
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {archive.cards.some((card) => !card.canDelete) && (
                <p className="mt-1 px-1 text-[11px] text-slate-400">
                  Hanya pembuat card atau Admin/Superadmin yang bisa menghapus card permanen.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );

  if (variant === "page") {
    return <div>{content}</div>;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Arsip — ${workspace?.name || ""}`}
      size="sm"
    >
      {content}
    </Modal>
  );
}
