import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const numberFormat = new Intl.NumberFormat("id-ID");

const metricTones = {
  default: {
    icon: "text-slate-400",
    value: "text-slate-900",
  },
  brand: {
    icon: "text-brand-600",
    value: "text-brand-800",
  },
  success: {
    icon: "text-green-600",
    value: "text-green-800",
  },
  warning: {
    icon: "text-amber-600",
    value: "text-amber-800",
  },
  danger: {
    icon: "text-red-600",
    value: "text-red-800",
  },
} as const;

export type MetricTone = keyof typeof metricTones;

/** Baris metrik dengan pemisah tipis; pakai di dalam MetricGrid. */
export function Metric({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone?: MetricTone;
}) {
  const palette = metricTones[tone];

  return (
    <div className="flex min-w-0 flex-col gap-3 bg-card px-3 py-4 sm:px-6 sm:py-5">
      <span className="flex items-center gap-2 text-[11px] leading-4 text-slate-500 sm:text-sm">
        <Icon
          size={15}
          className={cn("shrink-0", palette.icon)}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </span>
      <span
        className={cn(
          "font-display text-2xl font-semibold tabular-nums sm:text-3xl",
          palette.value,
        )}
      >
        {numberFormat.format(value)}
      </span>
    </div>
  );
}

/** Grid metrik: 2 kolom di ponsel, 4 kolom di layar lebih besar. */
export function MetricGrid({
  children,
  className,
  label = "Ringkasan angka",
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4",
        className,
      )}
    >
      {children}
    </section>
  );
}
