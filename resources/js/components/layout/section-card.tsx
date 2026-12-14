import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Kartu seksi standar portal: header (ikon, judul, deskripsi opsional, jumlah)
 * + area aksi, dengan bahasa visual yang sama di seluruh halaman.
 */
export function SectionCard({
  title,
  description,
  icon: Icon,
  count,
  action,
  children,
  className,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  count?: number;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]",
        className,
      )}
    >
      <header
        className={cn(
          "flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
          children ? "border-b border-border/70" : null,
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon ? (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
              <Icon size={16} aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-slate-900">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                {description}
              </p>
            ) : null}
          </div>
          {typeof count === "number" ? (
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {count}
            </span>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}
