// src/components/board/CommitHistoryPanel.jsx
import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  GitBranch,
  GitCommit,
  History,
  RefreshCw,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";
import Skeleton from "../ui/Skeleton";

const RECENT_THRESHOLD_MS = 60 * 60 * 1000; // 1 jam — dianggap "baru"
const COMMIT_PAGE_SIZE = 20;
const PUSH_COMMIT_PREVIEW = 8;

function relativeTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatDistanceToNow(date, { addSuffix: true, locale: idLocale });
}

/**
 * Panel commit history + push tracker di halaman board.
 *
 * Tab "Commit" mengambil histori commit langsung dari Gitea lewat
 * GET /gitea/boards/:boardId/commits (butuh PAT user), sedangkan tab "Push"
 * membaca push tracker hasil webhook (GET /gitea/boards/:boardId/push-events).
 */
export default function CommitHistoryPanel({ boardId, onClose }) {
  const [tab, setTab] = useState("commit");

  // --- Tab Commit ---
  const [branches, setBranches] = useState([]);
  const [branch, setBranch] = useState("");
  const [commits, setCommits] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [commitsLoading, setCommitsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [commitsError, setCommitsError] = useState(null);
  const [repoInfo, setRepoInfo] = useState(null);

  // --- Tab Push ---
  const [events, setEvents] = useState([]);
  const [pushLoading, setPushLoading] = useState(true);
  const [pushError, setPushError] = useState(null);

  const describeError = (err, fallback) => {
    const status = err.response?.status;
    const message = err.response?.data?.error;
    if (status === 400) {
      return {
        kind: "not-connected",
        message:
          message ||
          "Workspace ini belum terhubung ke repo Gitea manapun. Hubungkan dulu dari halaman Dashboard.",
      };
    }
    if (status === 403) {
      return {
        kind: "no-pat",
        message:
          message ||
          "Akun Gitea belum terhubung. Tambahkan Personal Access Token di Settings.",
      };
    }
    return { kind: "error", message: message || fallback };
  };

  const loadBranches = useCallback(async () => {
    try {
      const { data } = await api.get(`/gitea/boards/${boardId}/branches`);
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setRepoInfo({ owner: data.owner, repo: data.repo });
    } catch {
      // Dropdown cabang opsional: kalau gagal, commit tetap bisa dimuat
      // memakai branch default repo.
      setBranches([]);
    }
  }, [boardId]);

  const loadCommits = useCallback(
    async ({ nextPage = 1, append = false, nextBranch = branch } = {}) => {
      if (append) setLoadingMore(true);
      else setCommitsLoading(true);
      setCommitsError(null);

      try {
        const { data } = await api.get(`/gitea/boards/${boardId}/commits`, {
          params: {
            ...(nextBranch ? { branch: nextBranch } : {}),
            page: nextPage,
            limit: COMMIT_PAGE_SIZE,
          },
        });
        setRepoInfo({ owner: data.owner, repo: data.repo });
        setCommits((prev) =>
          append ? [...prev, ...(data.commits || [])] : data.commits || [],
        );
        setHasMore(Boolean(data.hasMore));
        setPage(nextPage);
      } catch (err) {
        // Saat "muat lebih banyak" gagal, hasil yang sudah tampil jangan hilang.
        if (!append) setCommits([]);
        setCommitsError(describeError(err, "Gagal memuat commit dari Gitea"));
      } finally {
        setCommitsLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boardId, branch],
  );

  const loadEvents = useCallback(async () => {
    setPushLoading(true);
    setPushError(null);
    try {
      const { data } = await api.get(`/gitea/boards/${boardId}/push-events`);
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setEvents([]);
      setPushError(describeError(err, "Gagal memuat push tracker"));
    } finally {
      setPushLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  useEffect(() => {
    loadBranches();
    loadCommits({ nextPage: 1, nextBranch: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  useEffect(() => {
    if (tab === "push") loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, boardId]);

  const handleBranchChange = (event) => {
    const value = event.target.value;
    setBranch(value);
    setCommits([]);
    loadCommits({ nextPage: 1, nextBranch: value });
  };

  const handleMore = () => loadCommits({ nextPage: page + 1, append: true });

  return (
    <section
      className="border-b border-slate-200 bg-white"
      aria-label="Riwayat commit dan push tracker"
    >
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 sm:px-6">
        {/* Label dan repo jadi satu grup yang boleh menyusut; tab + tombol
            tutup dikelompokkan supaya X tidak jatuh sendirian di 375px. */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex shrink-0 items-center gap-2 text-sm font-medium text-slate-700">
            <History size={16} className="shrink-0 text-slate-400" />
            <span className="whitespace-nowrap">Riwayat Gitea</span>
          </span>
          {repoInfo && (
            <span
              title={`${repoInfo.owner}/${repoInfo.repo}`}
              className="min-w-0 truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
            >
              {repoInfo.owner}/{repoInfo.repo}
            </span>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <div
            role="tablist"
            aria-label="Jenis riwayat"
            className="flex shrink-0 rounded-md border border-slate-200 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "commit"}
              onClick={() => setTab("commit")}
              className={`rounded px-2 py-1 text-xs font-medium transition ${
                tab === "commit"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              }`}
            >
              Commit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "push"}
              onClick={() => setTab("push")}
              className={`rounded px-2 py-1 text-xs font-medium transition ${
                tab === "push"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              }`}
            >
              Push
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Tutup riwayat Gitea"
            aria-label="Tutup riwayat Gitea"
            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {tab === "commit" ? (
        <div className="border-t border-slate-100 px-3 pb-3 pt-2 sm:px-6">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label
              htmlFor="commit-branch"
              className="flex items-center gap-1 text-xs text-slate-500"
            >
              <GitBranch size={14} /> Cabang
            </label>
            <select
              id="commit-branch"
              value={branch}
              onChange={handleBranchChange}
              className="input w-full max-w-full text-xs sm:w-56"
            >
              <option value="">Branch default</option>
              {branches.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadCommits({ nextPage: 1 })}
              title="Muat ulang commit"
              aria-label="Muat ulang commit"
              className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            >
              <RefreshCw size={14} />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto">
            {commitsLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="rounded-md bg-slate-50 p-2">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="mt-1.5 h-2.5 w-1/3" />
                  </div>
                ))}
              </div>
            ) : commitsError ? (
              <ErrorState
                message={commitsError.message}
                kind={commitsError.kind}
                onRetry={() => loadCommits({ nextPage: 1 })}
              />
            ) : commits.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada commit di cabang ini.
              </p>
            ) : (
              <ul className="space-y-1">
                {commits.map((commit) => (
                  <li
                    key={commit.sha}
                    className="flex flex-wrap items-start gap-x-2 gap-y-1 rounded-md p-2 text-xs hover:bg-slate-50"
                  >
                    <span className="min-w-0 flex-1 basis-full sm:basis-auto">
                      <span className="block truncate text-slate-700">
                        {commit.message || "(tanpa pesan commit)"}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-slate-400">
                        <span className="font-mono tabular-nums">
                          {commit.shortSha}
                        </span>
                        <span className="truncate">
                          {commit.author || "Tanpa penulis"}
                        </span>
                        <span className="font-mono tabular-nums">
                          {relativeTime(commit.date)}
                        </span>
                        {commit.branch && (
                          <span className="max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            {commit.branch}
                          </span>
                        )}
                      </span>
                    </span>
                    {commit.url && (
                      <a
                        href={commit.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex shrink-0 items-center gap-1 text-brand-600 hover:text-brand-700"
                      >
                        <ExternalLink size={12} /> Lihat
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!commitsLoading && !commitsError && hasMore && (
            <button
              type="button"
              onClick={handleMore}
              disabled={loadingMore}
              className="mt-2 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingMore ? "Memuat..." : "Muat lebih banyak"}
            </button>
          )}
        </div>
      ) : (
        <div className="border-t border-slate-100 px-3 pb-3 pt-2 sm:px-6">
          <div className="mb-2 flex items-center">
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <GitCommit size={14} /> Push dari webhook Gitea
            </span>
            <button
              type="button"
              onClick={loadEvents}
              title="Muat ulang push tracker"
              aria-label="Muat ulang push tracker"
              className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            >
              <RefreshCw size={14} />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto">
            {pushLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1].map((row) => (
                  <div key={row} className="rounded-md bg-slate-50 p-2">
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="mt-1.5 h-2.5 w-3/4" />
                  </div>
                ))}
              </div>
            ) : pushError ? (
              <ErrorState
                message={pushError.message}
                kind={pushError.kind}
                onRetry={loadEvents}
              />
            ) : events.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada push yang tercatat. Push ke repo workspace akan muncul
                di sini lewat webhook Gitea.
              </p>
            ) : (
              <ul className="space-y-2">
                {events.map((event) => {
                  const isRecent =
                    Date.now() - new Date(event.createdAt).getTime() <
                    RECENT_THRESHOLD_MS;
                  const eventCommits = event.commits || [];
                  return (
                    <li
                      key={event.id}
                      className={`rounded-md p-2 text-xs ${
                        isRecent ? "bg-green-50" : "bg-slate-50"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="flex min-w-0 flex-wrap items-center gap-1 text-slate-700">
                          <span className="truncate font-medium">
                            {event.repoOwner}/{event.repoName}
                          </span>
                          <span className="max-w-full truncate rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {event.branch}
                          </span>
                          {isRecent && (
                            <span className="rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-green-700">
                              Baru
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums text-slate-500">
                          {relativeTime(event.createdAt)}
                        </span>
                      </div>

                      <ul className="mt-1 space-y-0.5 text-slate-600">
                        {eventCommits
                          .slice(0, PUSH_COMMIT_PREVIEW)
                          .map((commit, index) => (
                            <li key={`${event.id}-${index}`} className="truncate">
                              <span className="font-mono tabular-nums text-slate-400">
                                {commit.id}
                              </span>{" "}
                              {commit.message} —{" "}
                              <span className="text-slate-400">
                                {commit.author}
                              </span>
                            </li>
                          ))}
                        {eventCommits.length > PUSH_COMMIT_PREVIEW && (
                          <li className="text-slate-400">
                            +{eventCommits.length - PUSH_COMMIT_PREVIEW} commit
                            lagi
                          </li>
                        )}
                        {eventCommits.length === 0 && (
                          <li className="text-slate-400">
                            Push tanpa commit (mis. hapus cabang).
                          </li>
                        )}
                      </ul>

                      {event.pusherName && (
                        <p className="mt-1 text-slate-400">
                          oleh {event.pusherName}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ErrorState({ message, kind, onRetry }) {
  const hint =
    kind === "not-connected"
      ? "Hubungkan repo dari Dashboard, lalu buka panel ini lagi."
      : kind === "no-pat"
        ? "Buka Settings untuk menghubungkan akun Gitea-mu."
        : null;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
      <p className="text-slate-700">{message}</p>
      {hint && <p className="mt-1 text-slate-500">{hint}</p>}
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 transition hover:bg-slate-100"
      >
        Coba lagi
      </button>
    </div>
  );
}
