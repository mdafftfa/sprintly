"use client";

import * as React from "react";

import api from "@/lib/api";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt?: string | null;
}

/**
 * Jumlah notifikasi belum dibaca untuk badge sidebar, sekaligus menampilkan
 * browser push untuk notifikasi Gitea baru.
 */
export function useNotificationsCount() {
  const [count, setCount] = React.useState(0);
  const seenIdsRef = React.useRef<Set<string> | null>(null);

  React.useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const { data } = await api.get<{ notifications: NotificationItem[] }>(
          "/workspaces/notifications/mine",
        );

        if (!active) return;

        const items = data.notifications;

        if (seenIdsRef.current === null) {
          seenIdsRef.current = new Set(items.map((item) => item.id));
        } else {
          for (const item of items) {
            if (
              item.type !== "gitea_push" ||
              item.readAt ||
              seenIdsRef.current.has(item.id)
            ) {
              continue;
            }
            seenIdsRef.current.add(item.id);

            if (
              !("Notification" in window) ||
              Notification.permission !== "granted"
            ) {
              continue;
            }

            try {
              const browserNotification = new Notification(item.title, {
                body: item.message,
                tag: item.id,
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

        setCount(items.filter((item) => !item.readAt).length);
      } catch {
        // Badge bukan hal kritis.
      }
    };

    void load();
    const interval = window.setInterval(load, 15000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return count;
}
