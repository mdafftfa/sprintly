"use client";

import * as React from "react";
import { Link, router } from "@inertiajs/react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ScrollText,
} from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { getDashboardPath } from "@/lib/dashboard-path";
import api, { apiErrorMessage } from "@/lib/api";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";
import { SectionCard } from "@/components/layout/section-card";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { BadgeColor } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";

type AuditLog = {
  id: string;
  action: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string | null;
  user?: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  } | null;
  card?: {
    id: string;
    title: string;
    boardId: string;
    boardTitle: string;
    workspaceId: string;
    workspaceName: string;
  } | null;
};

type AuditMeta = {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
};

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});

const numberFormat = new Intl.NumberFormat("id-ID");

const ACTION_LABELS: Record<string, string> = {
  card_created: "Card dibuat",
  card_updated: "Card diperbarui",
  card_archived: "Card diarsipkan",
  card_restored: "Card dipulihkan",
  comment_added: "Komentar ditambahkan",
  gitea_linked: "Gitea ditautkan",
  gitea_imported: "Import issue Gitea",
  gitea_push: "Push Gitea",
  timer_started: "Timer dimulai",
  timer_stopped: "Timer dihentikan",
  time_logged_manual: "Waktu dicatat manual",
};

function actionLabel(action: string): string {
  if (ACTION_LABELS[action]) {
    return ACTION_LABELS[action];
  }

  if (action.startsWith("gitea_")) {
    return `Gitea: ${action.slice(6).replaceAll("_", " ")}`;
  }

  return action.replaceAll("_", " ");
}

function actionColor(action: string): BadgeColor {
  if (action === "card_created") return "green";
  if (action === "card_archived") return "yellow";
  if (action === "card_restored") return "blue";
  if (action === "card_updated") return "purple";
  if (action.startsWith("gitea_")) return "orange";
  if (action.startsWith("timer_") || action.startsWith("time_")) return "blue";
  if (action === "comment_added") return "slate";

  return "slate";
}

export default function AuditLogPage() {
  const { user } = useAuth();
  const isMember = user?.role?.name === "member";

  const [logs, setLogs] = React.useState<AuditLog[]>([]);
  const [actions, setActions] = React.useState<string[]>([]);
  const [workspaces, setWorkspaces] = React.useState<
    Array<{ id: string; name: string }>
  >([]);
  const [meta, setMeta] = React.useState<AuditMeta>({
    currentPage: 1,
    lastPage: 1,
    perPage: 25,
    total: 0,
  });
  const [filters, setFilters] = React.useState({
    workspaceId: "all",
    action: "all",
    from: "",
    to: "",
  });
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isMember) {
      router.visit(getDashboardPath(user?.role?.name), { replace: true });
    }
  }, [isMember, user?.role?.name]);

  React.useEffect(() => {
    api
      .get<{ workspaces: Array<{ id: string; name: string }> }>("/workspaces")
      .then(({ data }) => setWorkspaces(data.workspaces))
      .catch(() => undefined);
  }, []);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params: Record<string, string> = { page: String(page) };

      if (filters.workspaceId !== "all") {
        params.workspaceId = filters.workspaceId;
      }
      if (filters.action !== "all") {
        params.action = filters.action;
      }
      if (filters.from) {
        params.from = filters.from;
      }
      if (filters.to) {
        params.to = filters.to;
      }

      const { data } = await api.get<{
        logs: AuditLog[];
        meta: AuditMeta;
        actions: string[];
      }>("/audit-log", { params });

      setLogs(data.logs);
      setMeta(data.meta);
      setActions(data.actions);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Audit trail gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  React.useEffect(() => {
    if (!isMember) {
      void loadLogs();
    }
  }, [isMember, loadLogs]);

  const updateFilter = (key: keyof typeof filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  const isFilterActive =
    filters.workspaceId !== "all" ||
    filters.action !== "all" ||
    filters.from !== "" ||
    filters.to !== "";

  const resetFilters = () => {
    setFilters({ workspaceId: "all", action: "all", from: "", to: "" });
    setPage(1);
  };

  if (isMember) {
    return <Spinner size="lg" className="h-64" />;
  }

  return (
    <PageContainer id="audit-trail" className="scroll-mt-6 py-8 sm:py-10">
      <PageHeader
        title="Audit Trail"
        description="Jejak aktivitas card, komentar, timer, dan integrasi Gitea di seluruh workspace."
      />

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full sm:w-56">
          <label
            htmlFor="audit-workspace"
            className="mb-1 block text-xs font-medium text-slate-500"
          >
            Workspace
          </label>
          <NativeSelect
            id="audit-workspace"
            value={filters.workspaceId}
            onChange={(event) =>
              updateFilter("workspaceId", event.target.value)
            }
          >
            <option value="all">Semua workspace</option>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="w-full sm:w-52">
          <label
            htmlFor="audit-action"
            className="mb-1 block text-xs font-medium text-slate-500"
          >
            Aksi
          </label>
          <NativeSelect
            id="audit-action"
            value={filters.action}
            onChange={(event) => updateFilter("action", event.target.value)}
          >
            <option value="all">Semua aksi</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {actionLabel(action)}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="w-full sm:w-40">
          <label
            htmlFor="audit-from"
            className="mb-1 block text-xs font-medium text-slate-500"
          >
            Dari tanggal
          </label>
          <Input
            id="audit-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => updateFilter("from", event.target.value)}
          />
        </div>

        <div className="w-full sm:w-40">
          <label
            htmlFor="audit-to"
            className="mb-1 block text-xs font-medium text-slate-500"
          >
            Sampai tanggal
          </label>
          <Input
            id="audit-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => updateFilter("to", event.target.value)}
          />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={resetFilters}
          disabled={!isFilterActive}
          className="gap-1.5 sm:ml-auto"
        >
          <RotateCcw size={13} /> Reset filter
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <Button onClick={() => void loadLogs()}>Coba lagi</Button>
        </div>
      ) : loading && logs.length === 0 ? (
        <div
          aria-label="Memuat audit trail"
          className="h-64 animate-pulse rounded-2xl bg-slate-100"
        />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={
            isFilterActive
              ? "Tidak ada aktivitas yang cocok"
              : "Belum ada aktivitas"
          }
          description={
            isFilterActive
              ? "Coba longgarkan filter workspace, aksi, atau rentang tanggal."
              : "Aktivitas card dan integrasi Gitea akan tampil di sini."
          }
          action={
            isFilterActive ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset filter
              </Button>
            ) : undefined
          }
          className="rounded-2xl border border-dashed border-border bg-card"
        />
      ) : (
        <SectionCard
          title="Aktivitas"
          description="Terbaru di atas, 25 aktivitas per halaman."
          icon={ScrollText}
          count={meta.total}
        >
          <div className="overflow-x-auto">
            <table
              aria-label="Audit trail aktivitas"
              className="w-full min-w-[52rem] border-collapse text-left"
            >
              <thead className="bg-brand-50/60">
                <tr className="text-xs font-semibold text-slate-600">
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Waktu
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Aktor
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Aksi
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Card
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Workspace
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="text-sm transition-colors hover:bg-brand-50/40"
                  >
                    <td className="border-b border-border px-4 py-3 whitespace-nowrap text-slate-600">
                      {log.createdAt ? (
                        <time dateTime={log.createdAt}>
                          {dateFormat.format(new Date(log.createdAt))}
                        </time>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="border-b border-border px-4 py-3">
                      {log.user ? (
                        <span className="flex items-center gap-2">
                          <UserAvatar
                            name={log.user.name}
                            src={log.user.avatarUrl}
                            size="sm"
                          />
                          <span className="max-w-40 truncate font-medium text-slate-800">
                            {log.user.name}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-500">Sistem</span>
                      )}
                    </td>
                    <td className="border-b border-border px-4 py-3">
                      <Badge color={actionColor(log.action)} title={log.action}>
                        {actionLabel(log.action)}
                      </Badge>
                    </td>
                    <td className="border-b border-border px-4 py-3">
                      {log.card ? (
                        <Link
                          href={`/card/${log.card.id}`}
                          className="inline-flex max-w-64 flex-col rounded-md transition-colors hover:text-brand-700"
                        >
                          <span className="truncate font-medium text-slate-800">
                            {log.card.title}
                          </span>
                          <span className="truncate text-xs text-slate-500">
                            {log.card.boardTitle}
                          </span>
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="border-b border-border px-4 py-3 text-slate-600">
                      {log.card?.workspaceName ?? (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <p className="text-xs text-slate-500">
              Menampilkan {numberFormat.format(logs.length)} dari{" "}
              {numberFormat.format(meta.total)} aktivitas
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={meta.currentPage <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="gap-1"
              >
                <ChevronLeft size={13} /> Sebelumnya
              </Button>
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Halaman {numberFormat.format(meta.currentPage)} /{" "}
                {numberFormat.format(meta.lastPage)}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={meta.currentPage >= meta.lastPage || loading}
                onClick={() => setPage((current) => current + 1)}
                className="gap-1"
              >
                Berikutnya <ChevronRight size={13} />
              </Button>
            </div>
          </div>
        </SectionCard>
      )}
    </PageContainer>
  );
}
