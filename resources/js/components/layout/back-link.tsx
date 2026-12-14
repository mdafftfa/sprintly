import * as React from "react";
import { Link } from "@inertiajs/react";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/utils";

/** Tautan kembali standar di halaman kerja (card, board, arsip). */
export function BackLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "mb-4 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-slate-500 transition-colors hover:bg-secondary hover:text-slate-800",
        className,
      )}
    >
      <ChevronLeft size={14} aria-hidden="true" />
      {children}
    </Link>
  );
}
