// src/components/PendingInvites.jsx
import { useState, useEffect, useRef, useCallback } from "react";
import { Bell, Check, X, Loader2, Eye } from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";

export default function PendingInvites() {
  const [invites, setInvites] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const containerRef = useRef(null);

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/workspaces/invites/mine");
      setInvites(data.invites);
    } catch {
      // Diam-diam gagal — notifikasi bukan hal kritis, jangan ganggu UX dengan toast error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvites();
  }, [fetchInvites]);

  // Tutup dropdown kalau klik di luar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const respond = async (membershipId, action) => {
    setProcessingId(membershipId);
    try {
      if (action === "accept") {
        await api.post(`/workspaces/invites/${membershipId}/accept`);
        toast.success("Undangan diterima!");
        window.dispatchEvent(new Event("workspace-invite-accepted"));
      } else {
        await api.post(`/workspaces/invites/${membershipId}/decline`);
        toast("Undangan ditolak");
      }
      setInvites((prev) => prev.filter((inv) => inv.id !== membershipId));
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memproses undangan");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost relative p-2.5"
        title="Undangan workspace"
        aria-label="Undangan workspace"
      >
        <Bell size={16} />
        {invites.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white ring-2 ring-white">
            {invites.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-1.5rem))] origin-top-right animate-slide-in rounded-lg border border-slate-200 bg-white shadow-pop">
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
                  <button
                    onClick={() =>
                      setPreviewId((current) =>
                        current === inv.id ? null : inv.id,
                      )
                    }
                    className="mt-2 flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                  >
                    <Eye size={16} /> Lihat workspace
                  </button>
                  {previewId === inv.id && (
                    <div className="mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                      <p>
                        {inv.workspace.description || "Tidak ada deskripsi."}
                      </p>
                      <p className="mt-1 text-slate-400">
                        Terima undangan untuk menambahkan workspace ke
                        Dashboard.
                      </p>
                    </div>
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => respond(inv.id, "accept")}
                      disabled={processingId === inv.id}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md bg-brand-600 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {processingId === inv.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Check size={16} />
                      )}
                      Terima
                    </button>
                    <button
                      onClick={() => respond(inv.id, "decline")}
                      disabled={processingId === inv.id}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <X size={16} /> Tolak
                    </button>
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
