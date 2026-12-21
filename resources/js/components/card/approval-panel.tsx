"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/avatar";
import type { CardApproval } from "@/types";

type Vote = "approve" | "reject";

const voteMeta = (
  value?: "approve" | "reject" | null,
): { label: string; color: "green" | "red" | "slate" } => {
  if (value === "approve") return { label: "Setuju", color: "green" };
  if (value === "reject") return { label: "Tidak setuju", color: "red" };
  return { label: "Belum", color: "slate" };
};

/**
 * Panel persetujuan assignee pada tahap Review / Testing. Semua assignee harus
 * setuju ATAU CI/CD Gitea lulus agar card bisa masuk Done; bila ada yang tidak
 * setuju atau CI gagal, card otomatis kembali ke In Progress.
 */
export function ApprovalPanel({
  cardId,
  onChanged,
}: {
  cardId: string;
  onChanged?: () => void;
}) {
  const [approval, setApproval] = React.useState<CardApproval | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState<Vote | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await api.get<{ approval: CardApproval }>(
        `/cards/${cardId}/approvals`,
      );
      setApproval(data.approval);
    } catch {
      // Panel informatif; jangan ganggu halaman card.
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const vote = async (value: Vote) => {
    setSubmitting(value);

    try {
      const { data } = await api.post<{
        approval: CardApproval;
        statusId?: string;
      }>(`/cards/${cardId}/approvals`, {
        vote: value,
        note: note.trim() || null,
      });

      setApproval(data.approval);
      setNote("");

      if (value === "reject") {
        toast.error(
          "Persetujuan ditolak — card dikembalikan ke In Progress.",
        );
      } else if (data.approval.allApproved) {
        toast.success("Semua assignee setuju. Card bisa diselesaikan.");
      } else {
        toast.success("Persetujuan dicatat.");
      }

      onChanged?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengirim persetujuan"));
    } finally {
      setSubmitting(null);
    }
  };

  if (loading) {
    return (
      <section
        aria-label="Persetujuan assignee"
        className="mb-4 rounded-2xl border border-border bg-paper/40 px-4 py-3"
      >
        <p className="text-xs text-slate-500">Memuat persetujuan...</p>
      </section>
    );
  }

  if (!approval) return null;

  const summaryColor = approval.anyRejected
    ? "red"
    : approval.allApproved
      ? "green"
      : "yellow";

  return (
    <section
      aria-label="Persetujuan assignee"
      className="mb-4 rounded-2xl border border-border bg-paper/40"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck size={15} className="shrink-0 text-brand-700" />
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Persetujuan Assignee
          </h3>
          {approval.hasAssignees ? (
            <Badge color={summaryColor}>
              {approval.approved}/{approval.total} setuju
            </Badge>
          ) : (
            <Badge color="slate">Tanpa assignee</Badge>
          )}
        </div>
      </header>

      <div className="space-y-3 px-4 py-3.5">
        {!approval.hasAssignees ? (
          <p className="text-xs leading-5 text-slate-500">
            Belum ada assignee. Tambahkan assignee agar mereka bisa memberi
            persetujuan terhadap perubahan pada card ini.
          </p>
        ) : (
          <>
            <p className="text-xs leading-5 text-slate-600">
              Semua assignee setuju atau CI/CD Gitea lulus → masuk Done. Ada yang
              tidak setuju atau CI gagal → kembali ke In Progress.
            </p>

            <ul className="space-y-1.5">
              {approval.voters.map((voter) => {
                const meta = voteMeta(voter.vote);

                return (
                  <li
                    key={voter.userId}
                    className="flex items-center gap-2 rounded-lg border border-border bg-white px-2.5 py-1.5"
                  >
                    <Link
                      href={`/profile/${voter.userId}`}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                      title={`Lihat profil ${voter.name ?? "pengguna"}`}
                    >
                      <UserAvatar
                        name={voter.name}
                        src={voter.avatarUrl}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 hover:text-brand-700 hover:underline">
                        {voter.name ?? "Tanpa nama"}
                      </span>
                    </Link>
                    {voter.note ? (
                      <span
                        className="hidden max-w-40 truncate text-[11px] text-slate-400 sm:inline"
                        title={voter.note}
                      >
                        “{voter.note}”
                      </span>
                    ) : null}
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </li>
                );
              })}
            </ul>

            {approval.canVote ? (
              <div className="space-y-2 border-t border-border/70 pt-3">
                <Textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={2}
                  placeholder="Catatan (opsional): mis. screenshot kurang jelas, commit belum lengkap, dsb."
                  maxLength={500}
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant={approval.myVote === "reject" ? "destructive" : "outline"}
                    size="sm"
                    loading={submitting === "reject"}
                    disabled={submitting !== null}
                    onClick={() => void vote("reject")}
                    className="gap-1.5"
                  >
                    <ThumbsDown size={13} /> Tidak setuju
                  </Button>
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    loading={submitting === "approve"}
                    disabled={submitting !== null}
                    onClick={() => void vote("approve")}
                    className="gap-1.5"
                  >
                    <ThumbsUp size={13} /> Setuju
                  </Button>
                </div>
                {approval.myVote ? (
                  <p className="text-right text-[11px] text-slate-400">
                    Persetujuanmu saat ini:{" "}
                    {approval.myVote === "approve" ? "Setuju" : "Tidak setuju"}.
                    Kamu bisa mengubahnya kapan saja.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                Hanya assignee yang bisa memberi persetujuan.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
