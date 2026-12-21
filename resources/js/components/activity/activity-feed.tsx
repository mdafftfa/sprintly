"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Bot, Clock } from "lucide-react";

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
  attachment_added: (m) =>
    typeof m?.fileName === "string"
      ? `mengunggah dokumen ${m.fileName}`
      : "mengunggah dokumen",
  attachment_removed: (m) =>
    typeof m?.fileName === "string"
      ? `menghapus dokumen ${m.fileName}`
      : "menghapus dokumen",
  gitea_linked: (m) =>
    `menautkan ke issue Gitea ${m?.repo ? `${m.repo} ` : ""}#${m?.issueId ?? ""}`,
  gitea_push: (m) => {
    const branch = m?.ref?.replace("refs/heads/", "") || "repo";
    const count = m?.commits?.length || 0;
    return `push ${count} commit ke ${branch}`;
  },
};

export function describeActivity(log: ActivityLog) {
  const describer = ACTION_DESCRIBERS[log.action];
  if (describer) return describer(log.metadata);

  // Event dinamis dari webhook Gitea, mis. gitea_opened, gitea_closed
  if (log.action?.startsWith("gitea_")) {
    const state = log.metadata?.issueState;
    return `memperbarui issue Gitea${state ? ` (jadi ${state})` : ""}`;
  }

  return log.action?.replaceAll("_", " ") || "melakukan aksi";
}

export function ActivityFeed({
  logs,
  loading = false,
  emptyText = "Belum ada aktivitas tercatat.",
  className,
}: {
  logs: ActivityLog[];
  loading?: boolean;
  emptyText?: string;
  className?: string;
}) {
  if (loading) {
    return (
      <p className="py-4 text-center text-sm text-slate-400">
        Memuat aktivitas...
      </p>
    );
  }

  if (logs.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-slate-400">{emptyText}</p>
    );
  }

  return (
    <div className={className ?? "space-y-3"}>
      {logs.map((log) => (
        <div key={log.id} className="flex gap-2.5">
          {log.user ? (
            <Link
              href={`/profile/${log.user.id}`}
              className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
              title={`Lihat profil ${log.user.name}`}
            >
              <UserAvatar
                name={log.user.name}
                src={log.user.avatarUrl}
                size="sm"
              />
            </Link>
          ) : (
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400"
              title="Dipicu otomatis oleh webhook Gitea"
            >
              <Bot size={12} />
            </div>
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-slate-700">
              {log.user ? (
                <Link
                  href={`/profile/${log.user.id}`}
                  className="font-medium text-slate-800 hover:text-brand-700 hover:underline"
                >
                  {log.user.name}
                </Link>
              ) : (
                <span className="font-medium">Gitea webhook</span>
              )}{" "}
              <span className="text-slate-500">{describeActivity(log)}</span>
            </p>
            {log.card ? (
              <p className="mt-0.5 truncate text-xs text-slate-400">
                <Link
                  href={`/card/${log.card.id}`}
                  className="font-medium text-slate-500 hover:text-brand-700 hover:underline"
                >
                  {log.card.title}
                </Link>
                {" · "}
                {log.card.workspaceName}
                {log.card.boardTitle ? ` / ${log.card.boardTitle}` : ""}
              </p>
            ) : null}
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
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
