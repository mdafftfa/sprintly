// src/components/board/ListPushTracker.jsx
import { useEffect, useState } from "react";
import {
  GitCommit,
  GitPullRequest,
  ExternalLink,
  Loader2,
  RefreshCw,
  Zap,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";

/**
 * Push tracker per kolom: commit/PR yang menyebut issue dari item checklist
 * list ini. Toggle-nya ada di header kolom (Column.jsx); komponen ini hanya
 * render isi panel. Data di-fetch otomatis saat panel dibuka, karena satu
 * board bisa punya banyak kolom dan sebagian besar belum tentu ada isinya.
 */
export default function ListPushTracker({ listId }) {
  const [entries, setEntries] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/lists/${listId}/push-tracker`);
      setEntries(data.entries);
    } catch (err) {
      setError(err.response?.data?.error || "Gagal memuat push tracker");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);

  return (
    <div className="mt-1 rounded-md bg-slate-50/80 p-1.5 ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[10px] leading-relaxed text-slate-400">
          Commit/PR yang menyebut nomor issue di checklist kolom ini.
        </span>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          title="Muat ulang push tracker"
          aria-label="Muat ulang push tracker"
          className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-600"
        >
          <RefreshCw
            size={10}
            className={loading ? "animate-spin" : undefined}
          />
        </button>
      </div>

      {loading && (
        <div className="flex items-center gap-1.5 px-0.5 py-1 text-[11px] text-slate-400">
          <Loader2 size={11} className="animate-spin" /> Memuat...
        </div>
      )}

      {error && <p className="px-0.5 py-1 text-[11px] text-amber-600">{error}</p>}

      {!loading && !error && entries?.length === 0 && (
        <div className="rounded-md border border-dashed border-slate-300 bg-white/70 p-2">
          <p className="text-[11px] font-medium text-slate-600">
            Belum ada aktivitas tercatat.
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
            Commit yang menyebut nomor issue akan muncul di sini, misalnya:
          </p>
          <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-1.5 text-[10px] text-slate-100">
            <code>{`git commit -m "fix: validasi login (#12)"`}</code>
          </pre>
        </div>
      )}

      {!loading &&
        entries?.map((entry) => (
          <div
            key={`${entry.source}:${entry.refKey}`}
            className="rounded-md bg-white/80 p-2 ring-1 ring-slate-200/80"
          >
            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
              <span className="flex min-w-0 items-center gap-1 font-medium text-slate-600">
                {entry.source === "pull_request" ? (
                  <GitPullRequest size={10} className="shrink-0" />
                ) : (
                  <GitCommit size={10} className="shrink-0" />
                )}
                <span className="shrink-0 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-semibold uppercase text-slate-500">
                  {entry.source === "pull_request" ? "PR" : "commit"}
                </span>
                <span className="truncate font-mono">
                  {entry.source === "pull_request"
                    ? `#${String(entry.refKey).replace("pr-", "")}`
                    : String(entry.refKey).slice(0, 7)}
                </span>
                {entry.branch && (
                  <span className="shrink-0 rounded bg-slate-200/80 px-1 py-0.5">
                    {entry.branch}
                  </span>
                )}
              </span>
              <span className="shrink-0">
                {formatDistanceToNow(new Date(entry.createdAt), {
                  addSuffix: true,
                  locale: idLocale,
                })}
              </span>
            </div>

            {entry.message && (
              <p className="mt-1 break-words text-[11px] text-slate-600">
                {entry.message}
              </p>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {entry.issueNumbers?.map((n) => (
                <span
                  key={n}
                  className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700"
                >
                  #{n}
                </span>
              ))}
              {entry.items?.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex max-w-full items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700"
                  title="Item checklist ini ditandai selesai otomatis"
                >
                  <Zap size={9} className="shrink-0" />
                  <span className="truncate">{item.content}</span>
                </span>
              ))}
            </div>

            <div className="mt-1 flex items-center justify-between gap-2">
              {entry.author ? (
                <p className="truncate text-[10px] text-slate-400">
                  oleh {entry.author}
                </p>
              ) : (
                <span />
              )}
              {entry.url && (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-brand-600 hover:underline"
                >
                  Lihat <ExternalLink size={9} />
                </a>
              )}
            </div>
          </div>
        ))}
    </div>
  );
}
