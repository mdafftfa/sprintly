"use client";

import * as React from "react";
import { AlertTriangle, Info, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

type ConfirmTone = "danger" | "default";

export interface ConfirmOptions {
  title?: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

interface ConfirmState extends ConfirmOptions {
  open: boolean;
  resolve: ((value: boolean) => void) | null;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<ConfirmState>({
    open: false,
    resolve: null,
  });

  const confirm = React.useCallback<ConfirmFn>((options) => {
    const normalized =
      typeof options === "string" ? { description: options } : options;

    return new Promise<boolean>((resolve) => {
      setState({
        ...normalized,
        open: true,
        resolve,
      });
    });
  }, []);

  const settle = React.useCallback(
    (value: boolean) => {
      setState((current) => {
        current.resolve?.(value);
        return { open: false, resolve: null };
      });
    },
    [],
  );

  const tone = state.tone ?? "danger";
  const Icon = tone === "danger" ? Trash2 : Info;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      <Dialog
        open={state.open}
        onOpenChange={(next) => {
          if (!next) settle(false);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-[15vh] max-w-[calc(100%-2rem)] translate-y-0 gap-0 rounded-2xl p-0 sm:max-w-md"
          onEscapeKeyDown={() => settle(false)}
          onInteractOutside={() => settle(false)}
        >
          <div className="flex gap-4 p-6">
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full",
                tone === "danger"
                  ? "bg-red-50 text-red-600 ring-1 ring-red-100"
                  : "bg-brand-50 text-brand-700 ring-1 ring-brand-100",
              )}
              aria-hidden="true"
            >
              {tone === "danger" ? (
                <AlertTriangle size={18} />
              ) : (
                <Icon size={18} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-display text-[16px] font-semibold text-slate-900">
                {state.title ?? "Konfirmasi"}
              </DialogTitle>
              {state.description ? (
                <DialogDescription className="mt-1.5 text-[13.5px] leading-6 text-slate-600">
                  {state.description}
                </DialogDescription>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => settle(false)}
              className="sm:w-auto"
            >
              {state.cancelLabel ?? "Batal"}
            </Button>
            <Button
              type="button"
              variant={tone === "danger" ? "destructive" : "default"}
              onClick={() => settle(true)}
              autoFocus
              className="sm:w-auto"
            >
              {state.confirmLabel ?? (tone === "danger" ? "Hapus" : "Lanjutkan")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

/**
 * Dialog konfirmasi berbasis promise, pengganti `window.confirm`.
 *
 * @example
 * const confirm = useConfirm();
 * if (!(await confirm({ description: "Hapus card ini?" }))) return;
 */
export function useConfirm(): ConfirmFn {
  const context = React.useContext(ConfirmContext);

  if (context === null) {
    throw new Error("useConfirm harus dipakai di dalam <ConfirmProvider>.");
  }

  return context;
}
