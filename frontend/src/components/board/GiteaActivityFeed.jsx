// src/components/board/GiteaActivityFeed.jsx
import { useEffect, useState } from "react";
import { GitCommit, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";

export default function GiteaActivityFeed({ boardId }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get(`/gitea/boards/${boardId}/push-events`)
      .then(({ data }) => {
        if (active) setEvents(data.events);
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

  return (
    <div className="border-b border-slate-200 bg-white">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between px-6 py-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <GitCommit size={14} />
          Push Terbaru dari Gitea {events.length > 0 && `(${events.length})`}
        </span>
        {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>

      {!collapsed && (
        <div className="max-h-48 overflow-y-auto px-6 pb-3">
          {loading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
              <Loader2 size={12} className="animate-spin" /> Memuat...
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div key={ev.id} className="rounded-md bg-slate-50 p-2 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="font-medium text-slate-700">
                      {ev.repoOwner}/{ev.repoName}
                      <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600">
                        {ev.branch}
                      </span>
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
                        <span className="font-mono text-slate-400">{c.id}</span>{" "}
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
                    <p className="mt-1 text-slate-400">oleh {ev.pusherName}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
