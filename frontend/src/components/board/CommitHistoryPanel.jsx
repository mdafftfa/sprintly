// src/components/board/CommitHistoryPanel.jsx
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  GitBranch,
  History,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import api from "../../services/api";
import Skeleton from "../ui/Skeleton";

const COMMIT_PAGE_SIZE = 20;

function relativeTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatDistanceToNow(date, { addSuffix: true, locale: idLocale });
}

/**
 * Panel riwayat commit di halaman board.
 *
 * Tinggi panel dibatasi (persentase viewport) dan daftar commit punya area
 * scroll sendiri, supaya kolom board tetap terlihat saat panel dibuka. Sumber
 * data tetap Gitea API lewat GET /gitea/boards/:boardId/commits.
 */
export default function CommitHistoryPanel({ boardId, onClose }) {
  const panelRef = useRef(null);
  const [branches, setBranches] = useState([]);
  const [branch, setBranch] = useState("");
  const [commits, setCommits] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [commitsLoading, setCommitsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [commitsError, setCommitsError] = useState(null);
  // Error saat "muat lebih banyak" dipisah dari error awal: daftar yang sudah
  // tampil tidak boleh hilang hanya karena halaman berikutnya gagal.
  const [moreError, setMoreError] = useState(null);
  const [repoInfo, setRepoInfo] = useState(null);

  const describeError = (err, fallback) => {
    const status = err.response?.status;
    const message = err.response?.data?.error;
    const code = err.response?.data?.details?.code;
    if (status === 401 || code === "GITEA_SESSION_EXPIRED") {
      return {
        kind: "gitea-session",
        message: message || "Sesi Gitea berakhir, login ulang dengan Gitea.",
      };
    }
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
          "Akun Gitea belum terhubung. Login dengan Gitea atau tambahkan Personal Access Token di Settings.",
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

      if (append) setMoreError(null);
      else setCommitsError(null);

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
        const described = describeError(err, "Gagal memuat commit dari Gitea");
        if (append) {
          setMoreError(described);
        } else {
          setCommits([]);
          setCommitsError(described);
        }
      } finally {
        setCommitsLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boardId, branch],
  );

  useEffect(() => {
    loadBranches();
    loadCommits({ nextPage: 1, nextBranch: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  // Fokus pindah ke panel saat dibuka, dan Escape menutupnya — supaya panel
  // bisa ditutup tanpa mouse dan pembaca layar langsung membacanya.
  useEffect(() => {
    panelRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleBranchChange = (event) => {
    const value = event.target.value;
    setBranch(value);
    setCommits([]);
    setMoreError(null);
    loadCommits({ nextPage: 1, nextBranch: value });
  };

  const handleMore = () => loadCommits({ nextPage: page + 1, append: true });

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className="flex max-h-[45vh] flex-col border-b border-slate-200 bg-white outline-none sm:max-h-[42vh]"
      aria-label="Riwayat commit Gitea"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2 sm:px-6">
        {/* Label dan repo jadi satu grup yang boleh menyusut; tombol tutup
            dikelompokkan supaya X tidak jatuh sendirian di 375px. */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex shrink-0 items-center gap-2 text-sm font-medium text-slate-700">
            <History size={16} className="shrink-0 text-slate-400" />
            <span className="whitespace-nowrap">Riwayat commit</span>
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

        <button
          type="button"
          onClick={onClose}
          title="Tutup riwayat commit"
          aria-label="Tutup riwayat commit"
          className="ml-auto shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 px-3 pb-1 pt-2 sm:px-6">
        <label
          htmlFor="commit-branch"
          className="flex shrink-0 items-center gap-1 text-xs text-slate-500"
        >
          <GitBranch size={14} /> Cabang
        </label>
        <select
          id="commit-branch"
          value={branch}
          onChange={handleBranchChange}
          className="input min-w-0 flex-1 text-xs sm:w-56 sm:flex-none"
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
          className="ml-auto shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Area scroll sendiri: tingginya sisa panel, bukan angka tetap, jadi
          baris terakhir tidak lagi terpotong oleh tinggi panel. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Daftar commit"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-2 pt-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-6"
      >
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
                className="flex items-start gap-2 rounded-md p-2 hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words text-[13px] font-medium leading-snug text-slate-800">
                    {commit.message || "(tanpa pesan commit)"}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                    <span className="font-mono tabular-nums text-slate-500">
                      {commit.shortSha}
                    </span>
                    <span className="max-w-full truncate">
                      {commit.author || "Tanpa penulis"}
                    </span>
                    <span className="tabular-nums">
                      {relativeTime(commit.date)}
                    </span>
                    {commit.branch && (
                      <span className="max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                        {commit.branch}
                      </span>
                    )}
                  </p>
                </div>
                {commit.url && (
                  <a
                    href={commit.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Lihat commit ${commit.shortSha} di Gitea`}
                    title="Buka commit di Gitea"
                    className="flex shrink-0 items-center gap-1 rounded p-1 text-xs text-brand-600 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <ExternalLink size={14} />
                    <span className="hidden sm:inline">Lihat</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-100 px-3 py-2 sm:px-6">
        {moreError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
            <p className="min-w-0 text-slate-600">{moreError.message}</p>
            <button
              type="button"
              onClick={handleMore}
              className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Coba lagi
            </button>
          </div>
        ) : loadingMore ? (
          <p
            className="flex items-center justify-center gap-2 py-1 text-xs text-slate-500"
            aria-live="polite"
          >
            <Loader2 size={14} className="animate-spin" /> Memuat commit
            berikutnya...
          </p>
        ) : hasMore ? (
          <button
            type="button"
            onClick={handleMore}
            aria-busy={loadingMore}
            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Muat lebih banyak
          </button>
        ) : commits.length > 0 ? (
          <p className="py-1 text-center text-[11px] text-slate-400">
            Semua commit di cabang ini sudah dimuat.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function ErrorState({ message, kind, onRetry }) {
  const hint =
    kind === "not-connected"
      ? "Hubungkan repo dari Dashboard, lalu buka panel ini lagi."
      : kind === "no-pat"
        ? "Buka Settings untuk menghubungkan akun Gitea-mu."
        : kind === "gitea-session"
          ? "Login ulang dengan Gitea dari halaman login, lalu buka panel ini lagi."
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
