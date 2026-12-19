"use client";

import * as React from "react";
import { CheckCircle2, GitBranch, RefreshCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ReviewCheck = {
  context: string;
  state: string;
  targetUrl?: string | null;
};

type ReviewReviewer = {
  reviewer: string;
  state: string;
};

type ReviewState = {
  verdict: "passed" | "failed" | "pending" | "missing";
  checksState: "success" | "failed" | "pending" | "missing";
  reviewsState: "approved" | "changes_requested" | "missing";
  approvals: number;
  changeRequests: number;
  checkedAt: string | null;
  checks: ReviewCheck[];
  reviewers: ReviewReviewer[];
};

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});

const verdictMeta: Record<
  ReviewState["verdict"],
  { label: string; color: "green" | "red" | "yellow" | "slate"; hint: string }
> = {
  passed: {
    label: "Lulus",
    color: "green",
    hint: "Semua check Gitea sukses dan semua reviewer menyetujui. Card boleh masuk Done.",
  },
  failed: {
    label: "Gagal",
    color: "red",
    hint: "Ada check gagal/error atau reviewer meminta perubahan. Card dikembalikan ke In Progress.",
  },
  pending: {
    label: "Menunggu",
    color: "yellow",
    hint: "Check atau review Gitea belum selesai. Card tetap di Review / Testing.",
  },
  missing: {
    label: "Belum ada data",
    color: "slate",
    hint: "Gitea belum melaporkan status CI/review untuk card ini.",
  },
};

const checkStateColor: Record<string, "green" | "red" | "yellow" | "slate"> = {
  success: "green",
  warning: "yellow",
  pending: "yellow",
  failure: "red",
  error: "red",
};

const reviewStateLabel: Record<string, string> = {
  APPROVED: "Menyetujui",
  REQUEST_CHANGES: "Minta perubahan",
  CHANGES_REQUESTED: "Minta perubahan",
  COMMENT: "Komentar",
  PENDING: "Menunggu",
};

/**
 * Panel gate review berbasis Gitea di halaman card:
 * status check/CI + review PR, dengan tombol tarik ulang data.
 */
export function ReviewPanel({
  cardId,
  onChanged,
}: {
  cardId: string;
  onChanged?: () => void;
}) {
  const [linked, setLinked] = React.useState(false);
  const [canOverride, setCanOverride] = React.useState(false);
  const [state, setState] = React.useState<ReviewState | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [syncing, setSyncing] = React.useState(false);
  const [overrideOpen, setOverrideOpen] = React.useState(false);
  const [overrideReason, setOverrideReason] = React.useState("");
  const [overriding, setOverriding] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await api.get<{
        linked: boolean;
        canOverride: boolean;
        state: ReviewState | null;
      }>(`/cards/${cardId}/review-state`);
      setLinked(data.linked);
      setCanOverride(data.canOverride);
      setState(data.state);
    } catch {
      // Panel bersifat informatif; jangan ganggu halaman card.
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const sync = async () => {
    setSyncing(true);

    try {
      const { data } = await api.post<{
        linked: boolean;
        canOverride?: boolean;
        state: ReviewState | null;
      }>(`/cards/${cardId}/review-state/sync`);

      setLinked(data.linked);
      setState(data.state);
      onChanged?.();

      if (data.state?.verdict === "passed") {
        toast.success("Review lulus — card dipindahkan ke Done.");
      } else if (data.state?.verdict === "failed") {
        toast.error("Review gagal — card dikembalikan ke In Progress.");
      } else {
        toast.info("Status Gitea ditarik. Check/review belum selesai.");
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menarik status dari Gitea."));
    } finally {
      setSyncing(false);
    }
  };

  const override = async (event: React.FormEvent) => {
    event.preventDefault();

    if (overrideReason.trim().length < 5) {
      toast.error("Alasan minimal 5 karakter.");
      return;
    }

    setOverriding(true);

    try {
      await api.post(`/cards/${cardId}/review-state/override`, {
        reason: overrideReason.trim(),
      });
      toast.success("Card dipaksa masuk Done. Alasan tercatat di audit.");
      setOverrideOpen(false);
      setOverrideReason("");
      onChanged?.();
      await load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memaksa card ke Done."));
    } finally {
      setOverriding(false);
    }
  };

  const meta = state ? verdictMeta[state.verdict] : null;

  return (
    <section
      aria-label="Review dan testing Gitea"
      className="rounded-2xl border border-border bg-paper/40"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <GitBranch size={15} className="shrink-0 text-brand-700" />
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Review &amp; Testing (Gitea)
          </h3>
          {meta ? <Badge color={meta.color}>{meta.label}</Badge> : null}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={sync}
          loading={syncing}
          disabled={!linked || syncing}
          className="gap-1.5"
          title="Tarik status CI & review terbaru dari Gitea"
        >
          <RefreshCw size={13} /> Cek ulang Gitea
        </Button>
      </header>

      <div className="space-y-3 px-4 py-3.5">
        {loading ? (
          <p className="text-xs text-slate-500">Memuat status review...</p>
        ) : !linked ? (
          <p className="text-xs leading-5 text-slate-500">
            Card ini belum tertaut ke issue/PR Gitea. Gate review hanya berlaku
            untuk card yang terhubung ke Gitea.
          </p>
        ) : (
          <>
            <p className="flex items-start gap-2 text-xs leading-5 text-slate-600">
              {state?.verdict === "passed" ? (
                <CheckCircle2
                  size={14}
                  className="mt-0.5 shrink-0 text-green-600"
                />
              ) : state?.verdict === "failed" ? (
                <TriangleAlert
                  size={14}
                  className="mt-0.5 shrink-0 text-red-600"
                />
              ) : null}
              {meta?.hint}
            </p>

            {state ? (
              <>
                {state.verdict === "missing" ||
                (state.checksState === "missing" &&
                  state.reviewsState === "missing") ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">
                    Tidak ada data CI/review dari Gitea untuk card ini — card
                    boleh dipindah ke Done manual (tercatat sebagai bypass di
                    audit).
                  </p>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-border bg-white px-3 py-2">
                    <p className="text-[11px] font-medium text-slate-500">
                      Check / CI
                    </p>
                    {state.checks.length === 0 ? (
                      <p className="mt-1 text-xs text-slate-500">
                        Belum ada status dari CI.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {state.checks.map((check) => (
                          <li
                            key={check.context}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-mono text-[11px] text-slate-700">
                              {check.context}
                            </span>
                            <Badge
                              color={checkStateColor[check.state] ?? "slate"}
                            >
                              {check.state}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg border border-border bg-white px-3 py-2">
                    <p className="text-[11px] font-medium text-slate-500">
                      Review PR
                    </p>
                    {state.reviewers.length === 0 ? (
                      <p className="mt-1 text-xs text-slate-500">
                        Belum ada reviewer yang menyetujui.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {state.reviewers.map((reviewer) => (
                          <li
                            key={reviewer.reviewer}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-[11px] text-slate-700">
                              @{reviewer.reviewer}
                            </span>
                            <Badge
                              color={
                                reviewer.state === "APPROVED"
                                  ? "green"
                                  : reviewer.state === "REQUEST_CHANGES" ||
                                      reviewer.state === "CHANGES_REQUESTED"
                                    ? "red"
                                    : "slate"
                              }
                            >
                              {reviewStateLabel[reviewer.state] ??
                                reviewer.state.toLowerCase()}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {state.checkedAt ? (
                  <p className="text-[11px] text-slate-400">
                    Terakhir dicek{" "}
                    {dateFormat.format(new Date(state.checkedAt))} ·{" "}
                    {state.approvals} setuju · {state.changeRequests} minta
                    perubahan
                  </p>
                ) : null}

                {canOverride && state.verdict !== "passed" ? (
                  <div className="border-t border-border/70 pt-3">
                    {overrideOpen ? (
                      <form onSubmit={override} className="space-y-2">
                        <label
                          htmlFor="override-reason"
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Alasan paksa ke Done (wajib, tercatat di audit)
                        </label>
                        <Textarea
                          id="override-reason"
                          value={overrideReason}
                          onChange={(event) =>
                            setOverrideReason(event.target.value)
                          }
                          rows={2}
                          placeholder="Mis. UAT manual disetujui PO"
                          minLength={5}
                          maxLength={500}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setOverrideOpen(false)}
                          >
                            Batal
                          </Button>
                          <Button
                            type="submit"
                            variant="destructive"
                            size="sm"
                            loading={overriding}
                          >
                            Paksa ke Done
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setOverrideOpen(true)}
                        className="gap-1.5"
                      >
                        <TriangleAlert size={13} /> Paksa ke Done (override)
                      </Button>
                    )}
                  </div>
                ) : null}
              </>
            ) : null}
          </>
        )}

      </div>
    </section>
  );
}
