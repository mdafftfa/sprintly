import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-9 w-full min-w-0 rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm shadow-[0_1px_1px_rgba(23,33,28,0.03)] transition-[border-color,box-shadow] outline-none placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-brand-500 focus-visible:ring-[3px] focus-visible:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400",
        "aria-invalid:border-red-500 aria-invalid:ring-[3px] aria-invalid:ring-red-500/15",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
