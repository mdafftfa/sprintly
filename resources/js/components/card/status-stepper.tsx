import * as React from "react";
import { Check, GitBranch, ListTodo, Timer, CircleCheck } from "lucide-react";

import { taskStage } from "@/lib/task-stage";
import { cn } from "@/lib/utils";

type StepperStatus = {
  id: string;
  title: string;
  position: number;
};

const fallbackStatuses: StepperStatus[] = [
  { id: "to-do", title: "To Do", position: 0 },
  { id: "in-progress", title: "In Progress", position: 1 },
  { id: "review", title: "Review / Testing", position: 2 },
  { id: "done", title: "Done", position: 3 },
];

function stageKey(title: string): string {
  return taskStage(title);
}

const stageHint: Record<string, string> = {
  todo: "Belum dikerjakan. Pindahkan ke In Progress saat mulai dikerjakan.",
  progress:
    "Sedang dikerjakan. Catat waktu lewat panel Timer, lalu ajukan ke Review / Testing.",
  review:
    "Review / Testing berbasis Gitea: check CI gagal atau reviewer minta perubahan → otomatis kembali ke In Progress; semua check sukses dan reviewer setuju → otomatis Done.",
  done: "Selesai. Ringkasan waktu, aktivitas, dan tautan Gitea tetap tersimpan di sini.",
  other: "",
};

const stageIcon: Record<string, typeof ListTodo> = {
  todo: ListTodo,
  progress: Timer,
  review: GitBranch,
  done: CircleCheck,
  other: ListTodo,
};

/**
 * Penunjuk tahap card pada satu halaman card. Fokus konten halaman berubah
 * sesuai tahap; perpindahan status tetap dilakukan lewat drag di board atau
 * gate review Gitea (tidak ada halaman terpisah per status).
 */
export function CardStatusStepper({
  statuses,
  currentStatusId,
  currentTitle,
  bordered = true,
}: {
  statuses?: StepperStatus[];
  currentStatusId?: string | null;
  currentTitle?: string | null;
  bordered?: boolean;
}) {
  const ordered = React.useMemo(() => {
    const items = statuses && statuses.length > 0 ? statuses : fallbackStatuses;

    return [...items].sort((a, b) => a.position - b.position);
  }, [statuses]);

  const currentIndex = React.useMemo(() => {
    const byId = ordered.findIndex((status) => status.id === currentStatusId);

    if (byId >= 0) {
      return byId;
    }

    const key = stageKey(currentTitle ?? "");

    return ordered.findIndex((status) => stageKey(status.title) === key);
  }, [ordered, currentStatusId, currentTitle]);

  const activeIndex = currentIndex >= 0 ? currentIndex : 0;
  const key = stageKey(currentTitle ?? ordered[activeIndex]?.title ?? "other");
  const hint = stageHint[key];
  const ActiveIcon = stageIcon[key];

  return (
    <div
      className={cn(
        "bg-paper/50 px-4 py-3.5 sm:px-6",
        bordered && "border-b border-border",
      )}
    >
      <ol className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
        {ordered.map((status, index) => {
          const isDone = index < activeIndex;
          const isActive = index === activeIndex;

          return (
            <li
              key={status.id}
              className="flex min-w-0 shrink-0 items-center gap-1"
            >
              {index > 0 ? (
                <span
                  className={cn(
                    "h-px w-5 shrink-0 sm:w-8",
                    isDone || isActive ? "bg-brand-300" : "bg-border",
                  )}
                  aria-hidden="true"
                />
              ) : null}
              <span
                aria-current={isActive ? "step" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
                  isActive
                    ? "border-brand-200 bg-brand-600 text-white"
                    : isDone
                      ? "border-green-200 bg-green-50 text-green-700"
                      : "border-border bg-white text-slate-500",
                )}
              >
                {isDone ? <Check size={11} aria-hidden="true" /> : null}
                {status.title}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex items-start gap-2">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700">
          <ActiveIcon size={13} aria-hidden="true" />
        </span>
        <p className="text-[12px] leading-5 text-slate-600">
          {hint || "Pindahkan status melalui board."}
          <span className="mt-0.5 block text-[11px] text-slate-400">
            Status diubah lewat drag di board (atau otomatis oleh gate review
            Gitea) — bukan halaman terpisah per status.
          </span>
        </p>
      </div>
    </div>
  );
}
