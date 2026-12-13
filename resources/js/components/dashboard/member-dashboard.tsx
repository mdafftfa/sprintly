"use client";

import * as React from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  ListTodo,
  TriangleAlert,
} from "lucide-react";
import { Link } from "@inertiajs/react";

import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { apiErrorMessage, getApiRouteUrl } from "@/lib/api";
import api from "@/lib/api";
import { member as memberDashboardRoute } from "@/routes/dashboard";
import type { Priority } from "@/types";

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
};

const numberFormat = new Intl.NumberFormat("id-ID");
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
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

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
        title={`Tugas saya, ${firstName}`}
        description="Fokus pada pekerjaan yang ditugaskan kepadamu."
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
        <div
          aria-label="Memuat tugas"
          className="animate-pulse space-y-5"
        >
          <div className="h-24 rounded-2xl bg-brand-100" />
          <div className="h-72 rounded-2xl bg-slate-100" />
        </div>
      ) : dashboard ? (
        <>
          <section
            aria-label="Ringkasan tugas"
            className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4"
          >
            <MemberMetric
              icon={ClipboardList}
              label="Total tugas"
              value={dashboard.stats.total}
            />
            <MemberMetric
              icon={ListTodo}
              label="Belum selesai"
              value={dashboard.stats.open}
              emphasis
            />
            <MemberMetric
              icon={TriangleAlert}
              label="Terlambat"
              value={dashboard.stats.overdue}
            />
            <MemberMetric
              icon={CircleCheck}
              label="Selesai"
              value={dashboard.stats.completed}
              success
            />
          </section>

          <section className="mt-8">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
                  Tugas terdekat
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Maksimal delapan tugas yang belum selesai.
                </p>
              </div>
              <span className="hidden text-sm font-medium text-slate-500 sm:block">
                {numberFormat.format(dashboard.stats.open)} belum selesai
              </span>
            </div>

            {dashboard.tasks.length > 0 ? (
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                {dashboard.tasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/board/${task.board.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border px-4 py-4 outline-none transition-colors last:border-b-0 hover:bg-brand-50/50 focus-visible:bg-brand-50/50 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">
                        {task.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-slate-500">
                        {task.workspace.name} / {task.board.title} / {task.status.title}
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
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
                <span className="mx-auto grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700">
                  <CircleCheck size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                  Semua tugas sudah tertangani
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Tugas baru yang diberikan kepadamu akan muncul di sini.
                </p>
              </div>
            )}
          </section>
        </>
      ) : null}
    </PageContainer>
  );
}

function MemberMetric({
  icon: Icon,
  label,
  value,
  emphasis = false,
  success = false,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number;
  emphasis?: boolean;
  success?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 bg-card px-3 py-4 sm:px-6 sm:py-5">
      <span className="flex items-center gap-2 text-[11px] leading-4 text-slate-500 sm:text-sm">
        <Icon
          size={15}
          className={
            success
              ? "shrink-0 text-green-600"
              : emphasis
                ? "shrink-0 text-brand-600"
                : "shrink-0 text-slate-400"
          }
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </span>
      <span
        className={`font-display text-2xl font-semibold tabular-nums sm:text-3xl ${
          success
            ? "text-green-800"
            : emphasis
              ? "text-brand-800"
              : "text-slate-900"
        }`}
      >
        {numberFormat.format(value)}
      </span>
    </div>
  );
}
