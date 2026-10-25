// src/components/dashboard/ArchiveModal.jsx
import { useCallback, useEffect, useState } from "react";
import { ArchiveRestore, Loader2, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import toast from "react-hot-toast";
import api from "../../services/api";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";
import { useConfirm } from "../../contexts/ConfirmContext";

function relativeTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatDistanceToNow(date, { addSuffix: true, locale: idLocale });
}

const plural = (count, singular, pluralForm) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

/**
 * Daftar isi arsip sebuah workspace.
 *
 * Menghapus board/card dari UI sekarang hanya mengarsipkan, jadi data tetap
 * ada. Modal ini satu-satunya tempat untuk memulihkannya atau menghapusnya
 * permanen — dua aksi yang sengaja dipisah supaya tidak ada yang terhapus
 * hanya karena salah klik.
 */
export default function ArchiveModal({
  open,
  workspace,
  canManage,
  onClose,
  onChanged,
}) {
  const confirm = useConfirm();
  const [archive, setArchive] = useState({ boards: [], cards: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const load = useCallback(async () => {
    if (!workspace) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/workspaces/${workspace.id}/archive`);
      setArchive({ boards: data.boards || [], cards: data.cards || [] });
    } catch (err) {
      setError(err.response?.data?.error || "Gagal memuat arsip");
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const restoreBoard = async (board) => {
    setBusyKey(`board-${board.id}`);
    try {
      await api.post(`/boards/${board.id}/restore`);
      toast.success("Board dipulihkan");
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memulihkan board");
    } finally {
      setBusyKey(null);
    }
  };

  const restoreCard = async (card) => {
    setBusyKey(`card-${card.id}`);
    try {
      await api.post(`/cards/${card.id}/restore`);
      toast.success("Card dipulihkan");
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memulihkan card");
    } finally {
      setBusyKey(null);
    }
  };

  const purgeBoard = async (board) => {
    const lists = board._count?.lists || 0;
    const ok = await confirm({
      title: `Hapus permanen board "${board.title}"?`,
      description: `${plural(
        lists,
        "kolom",
        "kolom",
      )} beserta card dan riwayatnya akan dihapus selamanya. Kalau hanya ingin menyembunyikannya, pakai Pulihkan lalu arsipkan lagi nanti. Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: "Hapus permanen",
    });
    if (!ok) return;

    setBusyKey(`board-${board.id}`);
    try {
      await api.delete(`/boards/${board.id}`, { params: { permanent: true } });
      toast.success("Board dihapus permanen");
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus board");
    } finally {
      setBusyKey(null);
    }
  };

  const purgeCard = async (card) => {
    const ok = await confirm({
      title: `Hapus permanen card "${card.title}"?`,
      description:
        "Komentar, checklist, dan tautan issue-nya ikut terhapus dan tidak bisa dikembalikan.",
      confirmLabel: "Hapus permanen",
    });
    if (!ok) return;

    setBusyKey(`card-${card.id}`);
    try {
      await api.delete(`/cards/${card.id}`, { params: { permanent: true } });
      toast.success("Card dihapus permanen");
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus card");
    } finally {
      setBusyKey(null);
    }
  };

  const total = archive.boards.length + archive.cards.length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Arsip — ${workspace?.name || ""}`}
      size="sm"
      compact
    >
      <p className="text-sm text-slate-500">
        Board dan card yang dihapus dari dashboard tersimpan di sini. Pulihkan
        kalau masih dibutuhkan, atau hapus permanen untuk membersihkannya.
      </p>

      {loading ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="rounded-lg border border-slate-100 p-3"
            >
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="mt-2 h-2.5 w-1/3" />
            </div>
          ))}
        </div>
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
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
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
                          {plural(board._count?.lists || 0, "kolom", "kolom")} ·
                          diarsipkan {relativeTime(board.archivedAt)}
                        </p>
                      </div>
                      {canManage ? (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => restoreBoard(board)}
                            disabled={busy}
                            title="Pulihkan board"
                            aria-label={`Pulihkan board ${board.title}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <ArchiveRestore size={16} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => purgeBoard(board)}
                            disabled={busy}
                            title="Hapus permanen"
                            aria-label={`Hapus permanen board ${board.title}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 size={16} />
                          </button>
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
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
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
                          {card.list?.board?.title || "Board"} ·{" "}
                          {card.list?.title || "List"} · diarsipkan{" "}
                          {relativeTime(card.archivedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => restoreCard(card)}
                          disabled={busy}
                          title="Pulihkan card"
                          aria-label={`Pulihkan card ${card.title}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <ArchiveRestore size={16} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => purgeCard(card)}
                          disabled={busy}
                          title="Hapus permanen"
                          aria-label={`Hapus permanen card ${card.title}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
