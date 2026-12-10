import * as React from "react";

import { cn } from "@/lib/utils";

const badgeColors = {
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  green: "bg-brand-50 text-brand-700 ring-brand-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  yellow: "bg-amber-50 text-amber-800 ring-amber-200",
  purple: "bg-violet-50 text-violet-700 ring-violet-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
} as const;

export type BadgeColor = keyof typeof badgeColors;

function Badge({
  color = "slate",
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { color?: BadgeColor }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        badgeColors[color],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export { Badge };
