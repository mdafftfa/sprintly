"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Bot, Clock } from "lucide-react";

import api from "@/lib/api";
import { UserAvatar } from "@/components/ui/avatar";
import type { ActivityLog, ActivityMetadata } from "@/types";

const FIELD_LABELS: Record<string, string> = {
  title: "judul",
  description: "deskripsi",
  priority: "priority",
  dueDate: "due date",
  position: "posisi",
  statusId: "status",
};

const ACTION_DESCRIBERS: Record<
  string,
  (metadata?: ActivityMetadata | null) => string
> = {
  card_created: () => "membuat card ini",
  card_updated: (m) => {
    const changed = Object.keys(m || {})
      .map((k) => FIELD_LABELS[k])
      .filter(Boolean);
    return changed.length > 0
      ? `memperbarui ${changed.join(", ")}`
      : "memperbarui card";
  },
  comment_added: () => "menambahkan komentar",
  gitea_linked: (m) =>
    `menautkan ke issue Gitea ${m?.repo ? `${m.repo} ` : ""}#${m?.issueId ?? ""}`,
  gitea_push: (m) => {
    const branch = m?.ref?.replace("refs/heads/", "") || "repo";
    const count = m?.commits?.length || 0;
    return `push ${count} commit ke ${branch}`;
  },
};

function describeActivity(log: ActivityLog) {
  const describer = ACTION_DESCRIBERS[log.action];
  if (describer) return describer(log.metadata);

  // Event dinamis dari webhook Gitea, mis. gitea_opened, gitea_closed
  if (log.action?.startsWith("gitea_")) {
    const state = log.metadata?.issueState;
    return `memperbarui issue Gitea${state ? ` (jadi ${state})` : ""}`;
  }

  return log.action?.replaceAll("_", " ") || "melakukan aksi";
}

export function ActivityTimeline({ cardId }: { cardId: string }) {
  const [logs, setLogs] = React.useState<ActivityLog[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<{ logs: ActivityLog[] }>(`/cards/${cardId}/activity`)
      .then(({ data }) => {
        if (active) setLogs(data.logs);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cardId]);

  if (loading) {
    return (
      <p className="py-4 text-center text-sm text-slate-400">
        Memuat aktivitas...
      </p>
    );
  }

  if (logs.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-slate-400">
        Belum ada aktivitas tercatat.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => (
        <div key={log.id} className="flex gap-2">
          {log.user ? (
            <UserAvatar
              name={log.user.name}
              src={log.user.avatarUrl}
              size="sm"
            />
          ) : (
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400"
              title="Dipicu otomatis oleh webhook Gitea"
            >
              <Bot size={12} />
            </div>
          )}
          <div className="flex-1 text-sm">
            <p className="text-slate-700">
              <span className="font-medium">
                {log.user?.name || "Gitea webhook"}
              </span>{" "}
              <span className="text-slate-500">{describeActivity(log)}</span>
            </p>
            <p className="flex items-center gap-1 text-xs text-slate-400">
              <Clock size={10} />
              {formatDistanceToNow(new Date(log.createdAt), {
                addSuffix: true,
                locale: idLocale,
              })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
