"use client";

import * as React from "react";
import { router } from "@inertiajs/react";
import {
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  GitBranch,
  Loader2,
  MessageSquare,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  url?: string | null;
  readAt?: string | null;
  createdAt: string;
}

const NOTIFICATION_ICONS: Record<string, React.ElementType> = {
  card_assigned: UserPlus,
  card_comment: MessageSquare,
  due_reminder: CalendarClock,
  gitea_push: GitBranch,
  review_passed: CheckCircle2,
  review_failed: TriangleAlert,
};

function NotificationIcon({ type }: { type: string }) {
  const Icon = NOTIFICATION_ICONS[type] || Check;
  return <Icon size={16} strokeWidth={2} aria-hidden="true" />;
}

function relativeTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    [],
  );
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ notifications: NotificationItem[] }>(
        "/workspaces/notifications/mine",
      );
      setNotifications(data.notifications);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal memuat notifikasi"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (notification: NotificationItem) => {
    if (notification.readAt) return;
    try {
      await api.post(`/workspaces/notifications/${notification.id}/read`);
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menandai notifikasi"));
    }
  };

  const openNotification = async (notification: NotificationItem) => {
    if (!notification.readAt) {
      await markRead(notification);
    }

    if (notification.url) {
      router.visit(notification.url);
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter((item) => !item.readAt);
    if (unread.length === 0) return;
    await Promise.all(unread.map((item) => markRead(item)));
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title="Notifikasi"
        description="Semua notifikasi pekerjaanmu. Terbaru di atas — klik notifikasi untuk membuka halaman terkait dan menandai sudah dibaca."
        actions={
          unreadCount > 0 ? (
            <>
              <Badge color="red">{unreadCount} baru</Badge>
              <Button variant="secondary" size="sm" onClick={markAllRead}>
                <Check size={14} /> Tandai semua dibaca
              </Button>
            </>
          ) : undefined
        }
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
          <EmptyState
            icon={BellRing}
            title="Belum ada notifikasi"
            description="Penugasan, komentar, tenggat, dan aktivitas Gitea akan muncul di sini."
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => void openNotification(notification)}
              className={cn(
                "group flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)] transition-colors sm:p-5",
                notification.readAt
                  ? "border-border bg-card hover:bg-secondary/40"
                  : "border-brand-200 bg-brand-50/40 hover:bg-brand-50/70",
                notification.url || !notification.readAt
                  ? "cursor-pointer"
                  : "cursor-default",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl ring-1",
                  notification.readAt
                    ? "bg-secondary text-slate-500 ring-border"
                    : "bg-white text-brand-700 ring-brand-100",
                )}
              >
                <NotificationIcon type={notification.type} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800">
                    {notification.title}
                  </span>
                  {!notification.readAt && (
                    <span className="size-1.5 shrink-0 rounded-full bg-brand-500" />
                  )}
                </span>
                <span className="mt-1 block text-sm leading-6 text-slate-600">
                  {notification.message}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-slate-400">
                  <span>{relativeTime(notification.createdAt)}</span>
                  {notification.url ? (
                    <span>· klik untuk buka</span>
                  ) : !notification.readAt ? (
                    <span>· klik untuk tandai dibaca</span>
                  ) : null}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
