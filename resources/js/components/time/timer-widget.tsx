"use client";

import { Link } from "@inertiajs/react";
import { Clock, Square } from "lucide-react";

import { useTimer } from "@/contexts/timer-context";
import { Button } from "@/components/ui/button";

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((value) => String(value).padStart(2, "0")).join(":");
}

export function TimerWidget() {
  const { running, elapsed, loading, stop } = useTimer();

  if (!running) return null;

  return (
    <div className="flex items-center gap-2.5 rounded-full border border-brand-200/80 bg-brand-50 py-1.5 pr-1.5 pl-3">
      <Clock size={15} className="shrink-0 text-brand-600" />
      <div className="hidden min-w-0 leading-tight sm:block">
        <Link
          href={`/board/${running.card?.status?.board?.id ?? ""}`}
          className="block max-w-[9.5rem] truncate text-xs font-medium text-brand-800 hover:underline"
          title={running.card?.title}
        >
          {running.card?.title ?? "Timer"}
        </Link>
        <p className="font-mono text-xs tabular-nums text-brand-700">
          {formatDuration(elapsed)}
        </p>
      </div>
      <span className="font-mono text-xs tabular-nums text-brand-700 sm:hidden">
        {formatDuration(elapsed)}
      </span>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => stop()}
        disabled={loading}
        className="size-7 shrink-0 rounded-full bg-brand-600 text-white hover:bg-brand-700 hover:text-white [&_svg]:size-3"
        title="Hentikan timer"
      >
        <Square size={12} fill="currentColor" />
      </Button>
    </div>
  );
}
