"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      toastOptions={{
        duration: 3000,
        classNames: {
          toast:
            "rounded-xl border border-border bg-white px-4 py-3 text-sm shadow-[0_10px_30px_-12px_rgba(26,10,46,0.35)]",
          description: "text-slate-500",
        },
      }}
    />
  );
}
