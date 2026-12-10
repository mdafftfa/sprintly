import * as React from "react";

import { cn } from "@/lib/utils";

/** Lebar konten utama: 100% layar, dengan padding dari `.page-shell`. */
function PageContainer({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("page-shell", className)} {...props}>
      {children}
    </div>
  );
}

function PageHeader({
  title,
  description,
  actions,
  aside,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5 pb-7 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-[2rem] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[2.5rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-[15px] leading-7 text-slate-600 sm:text-base">
            {description}
          </p>
        ) : null}
        {aside ? <div className="mt-3">{aside}</div> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export { PageContainer, PageHeader };
