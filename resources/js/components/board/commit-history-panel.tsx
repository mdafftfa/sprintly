"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  ExternalLink,
  GitBranch,
  History,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import type { GiteaCommitItem } from "@/types";

const COMMIT_PAGE_SIZE = 20;

type PanelError = {
  kind: "not-connected" | "no-pat" | "gitea-session" | "error";
  message: string;
};

function relativeTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatDistanceToNow(date, { addSuffix: true, locale: idLocale });
}

function describeError(error: unknown, fallback: string): PanelError {
  const status = (error as { response?: { status?: number } }).response?.status;
  const message = apiErrorMessage(error, fallback);
  if (status === 401) {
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
        "Akun Gitea belum terhubung. Tambahkan Personal Access Token di Settings.",
    };
  }
  return { kind: "error", message };
}

export function CommitHistoryPanel({
  boardId,
  onClose,
}: {
  boardId: string;
  onClose: () => void;
}) {
  const panelRef = React.useRef<HTMLElement>(null);
  const [branches, setBranches] = React.useState<string[]>([]);
  const [branch, setBranch] = React.useState("");
  const [commits, setCommits] = React.useState<GiteaCommitItem[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [commitsLoading, setCommitsLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [commitsError, setCommitsError] = React.useState<PanelError | null>(null);
  const [moreError, setMoreError] = React.useState<PanelError | null>(null);
  const [repoInfo, setRepoInfo] = React.useState<{
    owner: string;
    repo: string;
  } | null>(null);

  const loadBranches = React.useCallback(async () => {
    try {
      const { data } = await api.get<{
        owner: string;
        repo: string;
        branches: string[];
      }>(`/gitea/boards/${boardId}/branches`);
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setRepoInfo({ owner: data.owner, repo: data.repo });
    } catch {
      // Dropdown cabang opsional: commit tetap bisa dimuat dengan branch default.
      setBranches([]);
    }
  }, [boardId]);

  const loadCommits = React.useCallback(
    async ({
      nextPage = 1,
      append = false,
      nextBranch = branch,
    }: {
      nextPage?: number;
      append?: boolean;
      nextBranch?: string;
    } = {}) => {
      if (append) setLoadingMore(true);
      else setCommitsLoading(true);

      if (append) setMoreError(null);
      else setCommitsError(null);

      try {
        const { data } = await api.get<{
          owner: string;
          repo: string;
          hasMore: boolean;
          commits: GiteaCommitItem[];
        }>(`/gitea/boards/${boardId}/commits`, {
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
      } catch (error) {
        const described = describeError(error, "Gagal memuat commit dari Gitea");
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
    [boardId, branch],
  );

  React.useEffect(() => {
    loadBranches();
    loadCommits({ nextPage: 1, nextBranch: "" });
  }, [loadBranches, loadCommits]);

  // Escape menutup panel — tanpa perlu mouse.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleBranchChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setBranch(value);
    setCommits([]);
    setMoreError(null);
    loadCommits({ nextPage: 1, nextBranch: value });
  };

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className="flex max-h-[45vh] flex-col border-b border-slate-200 bg-white outline-none"
      aria-label="Riwayat commit Gitea"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-6 py-2">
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

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          title="Tutup riwayat commit"
          aria-label="Tutup riwayat commit"
          className="ml-auto size-7 shrink-0 text-slate-400 [&_svg]:size-4"
        >
          <X size={16} />
        </Button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 px-6 pt-2 pb-1">
        <label
          htmlFor="commit-branch"
          className="flex shrink-0 items-center gap-1 text-xs text-slate-500"
        >
          <GitBranch size={14} /> Cabang
        </label>
        <NativeSelect
          id="commit-branch"
          value={branch}
          onChange={handleBranchChange}
          className="h-8 min-w-0 flex-1 text-xs sm:w-56 sm:flex-none"
        >
          <option value="">Branch default</option>
          {branches.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </NativeSelect>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => loadCommits({ nextPage: 1 })}
          title="Muat ulang commit"
          aria-label="Muat ulang commit"
          className="ml-auto size-7 shrink-0 text-slate-400 [&_svg]:size-3.5"
        >
          <RefreshCw size={14} />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-2">
        {commitsLoading ? (
          <Spinner size="sm" className="py-6" />
        ) : commitsError ? (
          <ErrorState
            error={commitsError}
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
                  <p className="line-clamp-2 text-[13px] leading-snug font-medium break-words text-slate-800">
                    {commit.message || "(tanpa pesan commit)"}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                    <span className="font-mono text-slate-500 tabular-nums">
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
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-100 px-6 py-2">
        {moreError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
            <p className="min-w-0 text-slate-600">{moreError.message}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadCommits({ nextPage: page + 1, append: true })}
            >
              Coba lagi
            </Button>
          </div>
        ) : loadingMore ? (
          <p className="flex items-center justify-center gap-2 py-1 text-xs text-slate-500">
            <Loader2 size={14} className="animate-spin" /> Memuat commit
            berikutnya...
          </p>
        ) : hasMore ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadCommits({ nextPage: page + 1, append: true })}
            className="w-full"
          >
            Muat lebih banyak
          </Button>
        ) : commits.length > 0 ? (
          <p className="py-1 text-center text-[11px] text-slate-400">
            Semua commit di cabang ini sudah dimuat.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function ErrorState({
  error,
  onRetry,
}: {
  error: PanelError;
  onRetry: () => void;
}) {
  const hint =
    error.kind === "not-connected"
      ? "Hubungkan repo dari Dashboard, lalu buka panel ini lagi."
      : error.kind === "no-pat"
        ? "Buka Settings untuk menghubungkan akun Gitea-mu."
        : error.kind === "gitea-session"
          ? "Login ulang dengan Gitea, lalu buka panel ini lagi."
          : null;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
      <p className="text-slate-700">{error.message}</p>
      {hint && <p className="mt-1 text-slate-500">{hint}</p>}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="mt-2"
      >
        Coba lagi
      </Button>
    </div>
  );
}
