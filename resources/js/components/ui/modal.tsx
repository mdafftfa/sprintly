"use client";

import * as React from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

const modalSizes = {
  sm: "sm:max-w-md",
  md: "sm:max-w-2xl",
  lg: "sm:max-w-4xl",
  xl: "sm:max-w-6xl",
} as const;

export type ModalSize = keyof typeof modalSizes;

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  size?: ModalSize;
  className?: string;
  bodyClassName?: string;
  footer?: React.ReactNode;
};

function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  className,
  bodyClassName,
  footer,
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "top-[10vh] max-h-[85vh] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-y-auto rounded-2xl p-0",
          modalSizes[size],
          className,
        )}
      >
        {title ? (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-white/95 px-6 py-4 backdrop-blur">
              <DialogTitle>{title}</DialogTitle>
              <DialogClose className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-secondary hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none">
                <X className="size-4" />
                <span className="sr-only">Tutup</span>
              </DialogClose>
            </div>
            <div className={cn("p-6", bodyClassName)}>{children}</div>
          </>
        ) : (
          <>
            <DialogTitle className="sr-only">Dialog</DialogTitle>
            <div className={cn(bodyClassName)}>{children}</div>
          </>
        )}
        {footer ? (
          <div className="sticky bottom-0 border-t border-border bg-muted/50 px-6 py-4">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export { Modal };
