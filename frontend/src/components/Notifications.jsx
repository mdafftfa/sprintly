import { useCallback, useEffect, useRef, useState } from "react";
import {
  BellRing,
  CalendarClock,
  Check,
  Eye,
  GitBranch,
  Loader2,
  MessageSquare,
  UserPlus,
  X,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";

// Ikon per jenis notifikasi supaya jenisnya kebaca sekilas di daftar.
const NOTIFICATION_ICONS = {
  card_assigned: UserPlus,
  card_comment: MessageSquare,
  due_reminder: CalendarClock,
  gitea_push: GitBranch,
};

function NotificationIcon({ type }) {
  const Icon = NOTIFICATION_ICONS[type] || Check;
  return <Icon size={16} className="mt-0.5 shrink-0 text-brand-600" />;
}

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [invites, setInvites] = useState([]);
  const [processingId, setProcessingId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const containerRef = useRef(null);
  const seenIdsRef = useRef(null);
  const [permission, setPermission] = useState(() =>
    "Notification" in window ? Notification.permission : "unsupported",
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/workspaces/notifications/mine");
      setNotifications(data.notifications);

      if (seenIdsRef.current === null) {
        // Baseline saat halaman dimuat: semua notifikasi lama dianggap
        // sudah dilihat supaya tidak muncul sebagai spam browser notification.
        seenIdsRef.current = new Set(
          data.notifications.map((notification) => notification.id),
        );
      } else {
        for (const notification of data.notifications) {
          if (
            notification.type !== "gitea_push" ||
            notification.readAt ||
            seenIdsRef.current.has(notification.id)
          ) {
            continue;
          }
          seenIdsRef.current.add(notification.id);

          if (
            !("Notification" in window) ||
            Notification.permission !== "granted"
          ) {
            continue;
          }
          try {
            const browserNotification = new Notification(notification.title, {
              body: notification.message,
              tag: notification.id,
            });
            browserNotification.onclick = () => {
              window.focus();
              browserNotification.close();
            };
          } catch {
            // Browser menolak menampilkan notifikasi; abaikan.
          }
        }
      }

      const inviteResponse = await api.get("/workspaces/invites/mine");
      setInvites(inviteResponse.data.invites);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [load]);

  const markRead = async (notification) => {
    if (notification.readAt) return;
    await api.post(`/workspaces/notifications/${notification.id}/read`);
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const badgeCount = unreadCount + invites.length;

  const respond = async (membershipId, action) => {
    setProcessingId(membershipId);
    try {
      await api.post(`/workspaces/invites/${membershipId}/${action}`);
      setInvites((current) =>
        current.filter((invite) => invite.id !== membershipId),
      );
      if (action === "accept") {
        toast.success("Undangan diterima!");
        window.dispatchEvent(new Event("workspace-invite-accepted"));
      } else {
        toast("Undangan ditolak");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal memproses undangan");
    } finally {
      setProcessingId(null);
    }
  };

  const enableBrowserNotifications = async () => {
    if (!("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      // Permintaan izin gagal; biarkan status apa adanya.
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setOpen((current) => !current)}
        className="btn-ghost relative p-2.5"
        title="Notifikasi dan undangan"
        aria-label="Notifikasi dan undangan"
      >
        <BellRing size={16} />
        {badgeCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white ring-2 ring-white">
            {badgeCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-lg border border-slate-200 bg-white shadow-pop">
          <p className="border-b border-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            Notifikasi dan undangan
          </p>
          {permission === "default" && (
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
              <span className="text-xs text-slate-500">
                Aktifkan notifikasi browser untuk push baru
              </span>
              <button
                onClick={enableBrowserNotifications}
                className="shrink-0 text-xs font-medium text-brand-600"
              >
                Aktifkan
              </button>
            </div>
          )}
          {permission === "denied" && (
            <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
              Notifikasi browser diblokir. Izinkan lewat pengaturan situs di
              browser.
            </p>
          )}
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 size={16} className="animate-spin text-slate-400" />
            </div>
          ) : notifications.length === 0 && invites.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-400">
              Tidak ada notifikasi baru
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {invites.map((invite) => (
                <div
                  key={invite.id}
                  className="border-b border-slate-50 px-3 py-3"
                >
                  <p className="text-sm font-medium text-slate-800">
                    Undangan workspace
                  </p>
                  <p className="text-xs text-slate-500">
                    {invite.workspace.name} oleh {invite.workspace.owner?.name}
                  </p>
                  <button
                    onClick={() =>
                      setPreviewId((current) =>
                        current === invite.id ? null : invite.id,
                      )
                    }
                    className="mt-2 flex items-center gap-1 text-xs font-medium text-brand-600"
                  >
                    <Eye size={16} /> Lihat workspace
                  </button>
                  {previewId === invite.id && (
                    <p className="mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                      {invite.workspace.description || "Tidak ada deskripsi."}
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => respond(invite.id, "accept")}
                      disabled={processingId === invite.id}
                      className="flex-1 rounded-md bg-brand-600 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                      Terima
                    </button>
                    <button
                      onClick={() => respond(invite.id, "decline")}
                      disabled={processingId === invite.id}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-50"
                    >
                      <X size={16} /> Tolak
                    </button>
                  </div>
                </div>
              ))}
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => markRead(notification)}
                  className={`flex w-full gap-2 border-b border-slate-50 px-3 py-3 text-left last:border-0 hover:bg-slate-50 ${
                    notification.readAt ? "" : "bg-brand-50/40"
                  }`}
                >
                  <NotificationIcon type={notification.type} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-800">
                      {notification.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {notification.message}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
