"use client";

import * as React from "react";
import { Bell, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { PendingInvite } from "@/types";

export function PendingInvites() {
  const [invites, setInvites] = React.useState<PendingInvite[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [processingId, setProcessingId] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const fetchInvites = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ invites: PendingInvite[] }>(
        "/workspaces/invites/mine",
      );
      setInvites(data.invites);
    } catch {
      // Diam-diam gagal — notifikasi bukan hal kritis, jangan ganggu UX
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchInvites();
  }, [fetchInvites]);

  // Tutup dropdown kalau klik di luar
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const respond = async (membershipId: string, action: "accept" | "decline") => {
    setProcessingId(membershipId);
    try {
      if (action === "accept") {
        await api.post(`/workspaces/invites/${membershipId}/accept`);
        toast.success("Undangan diterima!");
      } else {
        await api.post(`/workspaces/invites/${membershipId}/decline`);
        toast("Undangan ditolak");
      }
      setInvites((prev) => prev.filter((inv) => inv.id !== membershipId));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal memproses undangan"));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen((o) => !o)}
        className="relative [&_svg]:size-4"
        title="Undangan workspace"
      >
        <Bell size={16} />
        {invites.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white">
            {invites.length}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="text-sm font-semibold text-slate-700">
              Undangan Workspace
            </p>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 size={16} className="animate-spin text-slate-400" />
              </div>
            ) : invites.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-400">
                Tidak ada undangan baru
              </p>
            ) : (
              invites.map((inv) => (
                <div
                  key={inv.id}
                  className="border-b border-slate-50 px-3 py-3 last:border-0"
                >
                  <p className="text-sm font-medium text-slate-800">
                    {inv.workspace.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    Diundang oleh {inv.workspace.owner?.name} sebagai{" "}
                    <span className="font-medium">{inv.role}</span>
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => respond(inv.id, "accept")}
                      disabled={processingId === inv.id}
                      className="flex-1 py-1.5 text-xs [&_svg]:size-3"
                    >
                      {processingId === inv.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Check size={12} />
                      )}
                      Terima
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => respond(inv.id, "decline")}
                      disabled={processingId === inv.id}
                      className="flex-1 py-1.5 text-xs [&_svg]:size-3"
                    >
                      <X size={12} /> Tolak
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
