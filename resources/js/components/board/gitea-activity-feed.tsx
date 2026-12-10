"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ChevronDown, ChevronUp, GitCommit, Loader2 } from "lucide-react";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { GiteaPushEvent } from "@/types";

const RECENT_THRESHOLD_MS = 60 * 60 * 1000; // 1 jam — dianggap "baru"
const AUTO_EXPAND_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 jam

type Recency = { latestIsRecent: boolean; recentIds: Set<string> };

export function GiteaActivityFeed({ boardId }: { boardId: string }) {
  const [events, setEvents] = React.useState<GiteaPushEvent[]>([]);
  const [recency, setRecency] = React.useState<Recency>(() => ({
    latestIsRecent: false,
    recentIds: new Set(),
  }));
  const [loading, setLoading] = React.useState(true);
  const [collapsed, setCollapsed] = React.useState(true);
  // Disimpan di ref supaya auto-expand tidak memicu fetch ulang tiap user
  // klik collapse/expand.
  const userToggledRef = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<{ events: GiteaPushEvent[] }>(`/gitea/boards/${boardId}/push-events`)
      .then(({ data }) => {
        if (!active) return;

        // Recency dihitung sekali saat data datang (bukan saat render) supaya
        // render tetap murni.
        const now = Date.now();
        const recentIds = new Set(
          data.events
            .filter(
              (ev) =>
                now - new Date(ev.createdAt).getTime() < RECENT_THRESHOLD_MS,
            )
            .map((ev) => ev.id),
        );
        const hasRecentPush =
          data.events.length > 0 &&
          now - new Date(data.events[0].createdAt).getTime() <
            AUTO_EXPAND_THRESHOLD_MS;

        setEvents(data.events);
        setRecency({ latestIsRecent: recentIds.has(data.events[0]?.id), recentIds });
        // Auto-expand kalau ada push yang cukup baru DAN user belum pernah
        // klik collapse/expand secara manual.
        if (hasRecentPush && !userToggledRef.current) setCollapsed(false);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boardId]);

  if (!loading && events.length === 0) return null;

  const { latestIsRecent, recentIds } = recency;

  return (
    <div
      className={`border-b transition-colors ${
        latestIsRecent
          ? "border-brand-200/70 bg-brand-50/50"
          : "border-border bg-card"
      }`}
    >
      <div className="page-shell">
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setCollapsed((c) => !c);
          userToggledRef.current = true;
        }}
        className="h-auto w-full justify-between rounded-none px-0 py-2.5 text-left font-normal hover:bg-transparent [&_svg]:size-3.5"
      >
        <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-slate-700">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
              latestIsRecent
                ? "bg-brand-600 text-white"
                : "bg-slate-200 text-slate-500"
            }`}
          >
            <GitCommit size={12} />
          </span>
          <span className="truncate">
            Push terbaru dari Gitea{" "}
            {events.length > 0 ? `(${events.length})` : ""}
          </span>
          {latestIsRecent && (
            <span className="shrink-0 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              Baru
            </span>
          )}
        </span>
        {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </Button>

      {!collapsed && (
        <div className="max-h-48 overflow-y-auto pb-3">
          {loading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
              <Loader2 size={12} className="animate-spin" /> Memuat...
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => {
                const isRecent = recentIds.has(ev.id);
                return (
                  <div
                    key={ev.id}
                    className={`rounded-lg p-2.5 text-xs ${
                      isRecent
                        ? "bg-brand-50 ring-1 ring-brand-200/80"
                        : "bg-secondary/60"
                    }`}
                  >
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-medium text-slate-700">
                        {ev.repoOwner}/{ev.repoName}
                        <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-600 ring-1 ring-border">
                          {ev.branch}
                        </span>
                        {isRecent && (
                          <span className="ml-1 rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Baru
                          </span>
                        )}
                      </span>
                      <span>
                        {formatDistanceToNow(new Date(ev.createdAt), {
                          addSuffix: true,
                          locale: idLocale,
                        })}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-slate-600">
                      {(ev.commits || []).slice(0, 3).map((c, i) => (
                        <li key={i} className="truncate">
                          <span className="font-mono text-slate-400">
                            {c.id}
                          </span>{" "}
                          {c.message} —{" "}
                          <span className="text-slate-400">{c.author}</span>
                        </li>
                      ))}
                      {(ev.commits || []).length > 3 && (
                        <li className="text-slate-400">
                          +{(ev.commits || []).length - 3} commit lagi
                        </li>
                      )}
                    </ul>
                    {ev.pusherName && (
                      <p className="mt-1 text-slate-400">
                        oleh {ev.pusherName}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
