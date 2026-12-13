"use client";

import * as React from "react";
import { router } from "@inertiajs/react";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { getDashboardPath } from "@/lib/dashboard-path";

export function GiteaCallbackClient() {
  const { loginWithToken } = useAuth();
  const [error, setError] = React.useState<string | null>(null);
  const ranOnce = React.useRef(false);

  React.useEffect(() => {
    if (ranOnce.current) return;
    ranOnce.current = true;

    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const oauthError = params.get("error");

    if (oauthError) {
      setError(oauthError);
      return;
    }
    if (!token) {
      setError("Token tidak ditemukan dari Gitea");
      return;
    }

    loginWithToken(token)
      .then((user) => {
        toast.success("Berhasil masuk dengan Gitea!");
        router.visit(getDashboardPath(user.role?.name), { replace: true });
      })
      .catch(() => {
        setError("Gagal menyelesaikan login Gitea");
      });
  }, [loginWithToken]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-5">
      <div className="w-full max-w-sm text-center">
        {error ? (
          <div className="rounded-xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(26,10,46,0.04)]">
            <span className="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-red-50 text-red-600 ring-1 ring-red-100">
              <AlertCircle size={20} />
            </span>
            <p className="mb-1 font-display text-base font-semibold text-slate-900">
              Login Gitea gagal
            </p>
            <p className="mb-4 text-[13px] leading-5 text-slate-500">{error}</p>
            <Button onClick={() => router.visit("/login", { replace: true })} className="w-full">
              Kembali ke login
            </Button>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(26,10,46,0.04)]">
            <Loader2
              size={28}
              className="mx-auto mb-4 animate-spin text-brand-600"
            />
            <p className="text-sm text-slate-600">
              Menyelesaikan login dengan Gitea...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
