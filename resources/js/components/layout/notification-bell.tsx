"use client";

import * as React from "react";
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
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { PendingInvite } from "@/types";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
}

const NOTIFICATION_ICONS: Record<string, React.ElementType> = {
  card_assigned: UserPlus,
  card_comment: MessageSquare,
  due_reminder: CalendarClock,
  gitea_push: GitBranch,
};

function NotificationIcon({ type }: { type: string }) {
  const Icon = NOTIFICATION_ICONS[type] || Check;
  return <Icon size={16} className="mt-0.5 shrink-0 text-brand-600" />;
}

export function NotificationBell({
  onDark = false,
  align = "end",
}: {
  onDark?: boolean;
  align?: "end" | "start";
}) {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    [],
  );
  const [invites, setInvites] = React.useState<PendingInvite[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [processingId, setProcessingId] = React.useState<string | null>(null);
  const [previewId, setPreviewId] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const seenIdsRef = React.useRef<Set<string> | null>(null);
  const [permission, setPermission] = React.useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported",
  );

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ notifications: NotificationItem[] }>(
        "/workspaces/notifications/mine",
      );
      setNotifications(data.notifications);

      if (seenIdsRef.current === null) {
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
            browserNotification.addEventListener("click", () => {
              window.focus();
              browserNotification.close();
            });
          } catch {
            // Browser menolak; abaikan.
          }
        }
      }

      const inviteResponse = await api.get<{ invites: PendingInvite[] }>(
        "/workspaces/invites/mine",
      );
      setInvites(inviteResponse.data.invites);
    } catch {
      // Lonceng bukan hal kritis.
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
    const interval = window.setInterval(load, 15000);
    return () => window.clearInterval(interval);
  }, [load]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markRead = async (notification: NotificationItem) => {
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

  const respond = async (membershipId: string, action: "accept" | "decline") => {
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
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memproses undangan"));
    } finally {
      setProcessingId(null);
    }
  };

  const enableBrowserNotifications = async () => {
    if (!("Notification" in window)) return;
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      // Biarkan status apa adanya.
    }
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const badgeCount = unreadCount + invites.length;

  return (
    <div className="relative" ref={containerRef}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen((current) => !current)}
        className={`relative size-12 ${
          onDark
            ? "text-plum-100/80 hover:bg-white/10 hover:text-white"
            : "text-slate-500 hover:bg-secondary hover:text-slate-900"
        }`}
        title="Notifikasi dan undangan"
        aria-label="Notifikasi dan undangan"
      >
        <BellRing className="size-8" />
        {badgeCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white ring-2 ring-white">
            {badgeCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          className={`absolute z-20 mt-2 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-card shadow-[0_18px_40px_-18px_rgba(26,10,46,0.28)] ${
            align === "start" ? "left-0" : "right-0"
          }`}
        >
          <p className="border-b border-border/70 px-4 py-3 font-display text-sm font-semibold text-slate-800">
            Notifikasi dan undangan
          </p>

          {permission === "default" && (
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
              <span className="text-xs text-slate-500">
                Aktifkan notifikasi browser untuk push baru
              </span>
              <button
                onClick={enableBrowserNotifications}
                className="shrink-0 text-xs font-medium text-brand-700"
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
                    {invite.workspace?.name} oleh {invite.workspace?.owner?.name}
                  </p>
                  <button
                    onClick={() =>
                      setPreviewId((current) =>
                        current === invite.id ? null : invite.id,
                      )
                    }
                    className="mt-2 flex items-center gap-1 text-xs font-medium text-brand-700"
                  >
                    <Eye size={14} /> Lihat workspace
                  </button>
                  {previewId === invite.id && (
                    <p className="mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                      {invite.workspace?.description || "Tidak ada deskripsi."}
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => respond(invite.id, "accept")}
                      disabled={processingId === invite.id}
                      className="flex-1 text-xs"
                    >
                      Terima
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => respond(invite.id, "decline")}
                      disabled={processingId === invite.id}
                      className="flex flex-1 items-center justify-center gap-1 text-xs"
                    >
                      <X size={16} /> Tolak
                    </Button>
                  </div>
                </div>
              ))}

              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => markRead(notification)}
                  className={`flex w-full gap-2.5 border-b border-border/50 px-4 py-3 text-left transition-colors last:border-0 hover:bg-secondary/60 ${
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
