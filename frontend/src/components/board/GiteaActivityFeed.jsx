// src/components/board/GiteaActivityFeed.jsx
import { useEffect, useState } from "react";
import {
  GitCommit,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";

const RECENT_THRESHOLD_MS = 60 * 60 * 1000; // 1 jam — dianggap "baru"

export default function GiteaActivityFeed({ boardId }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  // Default collapsed supaya board muat 1 layar tanpa scroll. Pilihan user
  // diingat selama sesi tab ini, tidak reset tiap pindah board.
  const [collapsed, setCollapsed] = useState(
    () => sessionStorage.getItem("giteaFeedCollapsed") !== "0",
  );

  const loadEvents = async (active = true) => {
    try {
      const { data } = await api.get(`/gitea/boards/${boardId}/push-events`);
      if (!active) return;
      setEvents(data.events);
      // Tidak lagi auto-expand saat ada push baru — user yang buka manual.
    } catch {
      // Feed bukan blocker board.
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadEvents(active).finally(() => {
      if (active) setLoading(false);
    });
    const interval = setInterval(() => loadEvents(active), 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  const toggleCollapsed = () => {
    sessionStorage.setItem("giteaFeedCollapsed", collapsed ? "0" : "1");
    setCollapsed((c) => !c);
  };

  if (!loading && events.length === 0) return null;

  const latestIsRecent =
    events.length > 0 &&
    Date.now() - new Date(events[0].createdAt).getTime() < RECENT_THRESHOLD_MS;

  return (
    <div
      className={`border-b transition-colors ${latestIsRecent ? "border-green-200 bg-green-50/60" : "border-slate-200 bg-white"}`}
    >
      <div className="flex w-full items-center gap-2 px-3 py-1.5 text-left sm:px-6">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700">
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center ${latestIsRecent ? "text-green-600" : "text-slate-400"}`}
            >
              <GitCommit size={16} />
            </span>
            <span className="truncate">
              Push Terbaru dari Gitea{" "}
              {events.length > 0 && `(${events.length})`}
            </span>
            {latestIsRecent && (
              <span className="rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-green-700">
                Baru
              </span>
            )}
          </span>
        </button>
        <span className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            title="Muat ulang push tracker"
            aria-label="Muat ulang push tracker"
            onClick={(event) => {
              event.stopPropagation();
              loadEvents();
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          >
            <RefreshCw size={16} />
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            title={collapsed ? "Buka riwayat push" : "Tutup riwayat push"}
            aria-label={collapsed ? "Buka riwayat push" : "Tutup riwayat push"}
            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </span>
      </div>

      {!collapsed && (
        <div className="max-h-40 overflow-y-auto px-3 pb-2 sm:px-6">
          {loading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
              <Loader2 size={16} className="animate-spin" /> Memuat...
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => {
                const isRecent =
                  Date.now() - new Date(ev.createdAt).getTime() <
                  RECENT_THRESHOLD_MS;
                return (
                  <div
                    key={ev.id}
                    className={`rounded-md p-2 text-xs ${isRecent ? "bg-green-50" : "bg-slate-50"}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="min-w-0 truncate font-medium text-slate-700">
                        {ev.repoOwner}/{ev.repoName}
                        <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600">
                          {ev.branch}
                        </span>
                        {isRecent && (
                          <span className="ml-1 rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-green-700">
                            Baru
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {formatDistanceToNow(new Date(ev.createdAt), {
                          addSuffix: true,
                          locale: idLocale,
                        })}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-slate-600">
                      {(ev.commits || []).slice(0, 3).map((c, i) => (
                        <li key={i} className="truncate">
                          <span className="font-mono tabular-nums text-slate-400">
                            {c.id}
                          </span>{" "}
                          {c.message} —{" "}
                          <span className="text-slate-400">{c.author}</span>
                        </li>
                      ))}
                      {(ev.commits || []).length > 3 && (
                        <li className="text-slate-400">
                          +{ev.commits.length - 3} commit lagi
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
  );
}
