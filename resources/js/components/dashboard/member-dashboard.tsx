"use client";

import * as React from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  FolderKanban,
  History,
  ListTodo,
  TriangleAlert,
} from "lucide-react";
import { Link } from "@inertiajs/react";

import { ActivityFeed } from "@/components/activity/activity-feed";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";
import { Metric, MetricGrid } from "@/components/layout/metric";
import { SectionCard } from "@/components/layout/section-card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { apiErrorMessage, getApiRouteUrl } from "@/lib/api";
import api from "@/lib/api";
import { member as memberDashboardRoute } from "@/routes/dashboard";
import type { ActivityLog, Priority } from "@/types";

type MemberDashboardResponse = {
  stats: {
    total: number;
    open: number;
    completed: number;
    overdue: number;
  };
  tasks: Array<{
    id: string;
    title: string;
    priority: Priority;
    dueDate: string | null;
    status: { title: string };
    board: { id: string; title: string };
    workspace: { id: string; name: string };
  }>;
  activities: ActivityLog[];
};

type MemberWorkspace = {
  id: string;
  name: string;
  giteaRepoOwner?: string | null;
  giteaRepoName?: string | null;
  giteaRepoAvatarUrl?: string | null;
  _count?: { boards?: number };
};

const numberFormat = new Intl.NumberFormat("id-ID");

function initialsOf(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

const dueDateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const priorityLabel: Record<Priority, string> = {
  low: "Rendah",
  normal: "Normal",
  high: "Tinggi",
  urgent: "Mendesak",
};

const priorityClass: Record<Priority, string> = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-blue-50 text-blue-700",
  high: "bg-amber-50 text-amber-800",
  urgent: "bg-red-50 text-red-700",
};

export function MemberDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] =
    React.useState<MemberDashboardResponse | null>(null);
  const [workspaces, setWorkspaces] = React.useState<MemberWorkspace[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;

    api
      .get<{ workspaces: MemberWorkspace[] }>("/workspaces")
      .then(({ data }) => {
        if (active) {
          setWorkspaces(data.workspaces);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get<MemberDashboardResponse>(
        getApiRouteUrl(memberDashboardRoute.url()),
      );
      setDashboard(data);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Daftar tugas gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "kamu";

  return (
    <PageContainer id="member-tasks" className="scroll-mt-6 py-8 sm:py-10">
      <PageHeader
        title={`Halo, ${firstName}`}
        description="Ringkasan tugas yang ditugaskan kepadamu atau kamu buat sendiri, plus pintasan ke workspace."
        actions={
          <Link
            href="/member/workspace"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100"
          >
            Buka Workspace <ArrowUpRight size={13} />
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <Button onClick={() => void loadDashboard()}>Coba lagi</Button>
        </div>
      ) : loading && !dashboard ? (
        <div aria-label="Memuat tugas" className="animate-pulse space-y-5">
          <div className="h-24 rounded-2xl bg-brand-100" />
          <div className="h-72 rounded-2xl bg-slate-100" />
        </div>
      ) : dashboard ? (
        <>
          <MetricGrid label="Ringkasan tugas">
            <Metric
              icon={ClipboardList}
              label="Total tugas"
              value={dashboard.stats.total}
            />
            <Metric
              icon={ListTodo}
              label="Belum selesai"
              value={dashboard.stats.open}
              tone="brand"
            />
            <Metric
              icon={TriangleAlert}
              label="Terlambat"
              value={dashboard.stats.overdue}
              tone="warning"
            />
            <Metric
              icon={CircleCheck}
              label="Selesai"
              value={dashboard.stats.completed}
              tone="success"
            />
          </MetricGrid>

          <SectionCard
            title="Workspace"
            description="Repo Gitea yang bisa kamu kerjakan."
            icon={FolderKanban}
            count={workspaces.length}
            action={
              workspaces.length > 0 ? (
                <Link
                  href="/member/workspace"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50"
                >
                  Lihat semua <ArrowUpRight size={13} />
                </Link>
              ) : undefined
            }
            className="mt-6"
          >
            {workspaces.length > 0 ? (
              <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
                {workspaces.slice(0, 4).map((workspace) => {
                  const repo = workspace.giteaRepoName
                    ? `${workspace.giteaRepoOwner ?? ""}/${workspace.giteaRepoName}`
                    : null;

                  return (
                    <Link
                      key={workspace.id}
                      href={`/workspace/${workspace.id}/profile`}
                      className="group flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      {workspace.giteaRepoAvatarUrl ? (
                        <img
                          src={workspace.giteaRepoAvatarUrl}
                          alt=""
                          className="size-10 shrink-0 rounded-lg border border-border object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 font-display text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                          {initialsOf(workspace.name)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900">
                          {workspace.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {repo || "Workspace"} ·{" "}
                          {numberFormat.format(workspace._count?.boards ?? 0)}{" "}
                          board
                        </span>
                      </span>
                      <ArrowUpRight
                        size={15}
                        className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-600"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title="Belum ada workspace"
                description="Workspace dibuat otomatis dari repo Gitea organisasi."
                action={
                  <Link
                    href="/member/workspace"
                    className="text-sm font-medium text-brand-700 hover:text-brand-800"
                  >
                    Buka halaman Workspace
                  </Link>
                }
              />
            )}
          </SectionCard>

          <SectionCard
            title="Tugas terdekat"
            description="Maksimal delapan tugas belum selesai — ditugaskan kepadamu atau kamu buat sendiri."
            icon={ClipboardList}
            count={dashboard.stats.open}
            className="mt-6"
          >
            {dashboard.tasks.length > 0 ? (
              <div>
                {dashboard.tasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/board/${task.board.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border/70 px-4 py-4 outline-none transition-colors last:border-b-0 hover:bg-brand-50/50 focus-visible:bg-brand-50/50 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">
                        {task.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-slate-500">
                        {task.workspace.name} / {task.board.title} /{" "}
                        {task.status.title}
                      </span>
                    </span>
                    <span
                      className={`row-span-2 rounded-full px-2.5 py-1 text-[11px] font-medium sm:row-span-1 ${priorityClass[task.priority]}`}
                    >
                      {priorityLabel[task.priority]}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-slate-500 sm:justify-self-end">
                      <CalendarDays size={13} aria-hidden="true" />
                      {task.dueDate
                        ? dueDateFormat.format(new Date(task.dueDate))
                        : "Tanpa tenggat"}
                      <ArrowUpRight
                        size={14}
                        className="ml-1 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CircleCheck}
                title="Semua tugas sudah tertangani"
                description="Tugas baru yang ditugaskan kepadamu atau kamu buat sendiri akan muncul di sini."
              />
            )}
          </SectionCard>

          <SectionCard
            title="Aktivitas terbaru"
            description="Aktivitas terbaru di workspace dan card."
            icon={History}
            count={dashboard.activities.length}
            className="mt-6"
          >
            {dashboard.activities.length > 0 ? (
              <div className="p-4 sm:p-5">
                <ActivityFeed logs={dashboard.activities} />
              </div>
            ) : (
              <EmptyState
                icon={History}
                title="Belum ada aktivitas"
                description="Aktivitas terbaru akan tampil di sini."
              />
            )}
          </SectionCard>
        </>
      ) : null}
    </PageContainer>
  );
}
