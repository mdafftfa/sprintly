"use client";

import * as React from "react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";
import { SectionCard } from "@/components/layout/section-card";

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
  review_passed: CheckCircle2,
  review_failed: TriangleAlert,
};

function NotificationIcon({ type }: { type: string }) {
  const Icon = NOTIFICATION_ICONS[type] || Check;
  return <Icon size={16} className="mt-0.5 shrink-0 text-brand-600" />;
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
        description="Semua notifikasi pekerjaanmu."
        actions={
          unreadCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={markAllRead}>
              <Check size={14} /> Tandai semua dibaca
            </Button>
          ) : undefined
        }
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <SectionCard
          title="Notifikasi"
          description="Terbaru di atas. Klik untuk menandai sudah dibaca."
          icon={BellRing}
          count={notifications.length}
          action={
            unreadCount > 0 ? (
              <Badge color="red">{unreadCount} baru</Badge>
            ) : undefined
          }
        >
          {notifications.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title="Belum ada notifikasi"
              description="Penugasan, komentar, tenggat, dan aktivitas Gitea akan muncul di sini."
            />
          ) : (
            <ul>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => markRead(notification)}
                    className={`flex w-full gap-3 border-b border-border/50 px-5 py-4 text-left transition-colors last:border-0 hover:bg-secondary/60 ${
                      notification.readAt ? "" : "bg-brand-50/40"
                    }`}
                  >
                    <NotificationIcon type={notification.type} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="block text-sm font-medium text-slate-800">
                          {notification.title}
                        </span>
                        {!notification.readAt && (
                          <span className="size-1.5 shrink-0 rounded-full bg-brand-500" />
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {notification.message}
                      </span>
                      <span className="mt-1 block font-mono text-[11px] text-slate-400">
                        {relativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      )}
    </PageContainer>
  );
}
