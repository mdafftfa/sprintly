"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { GitCommitHorizontal, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import type { Comment, GiteaCommitItem, User } from "@/types";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function CommentList({
  cardId,
  boardId,
  comments = [],
  assignees = [],
  onReload,
}: {
  cardId: string;
  boardId?: string | null;
  comments?: Comment[];
  assignees?: User[];
  onReload?: () => void;
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [content, setContent] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [showCommits, setShowCommits] = React.useState(false);
  const [commits, setCommits] = React.useState<GiteaCommitItem[]>([]);
  const [commitsLoading, setCommitsLoading] = React.useState(false);
  const [commitsError, setCommitsError] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    setShowCommits(false);
    setCommits([]);
    setCommitsError(null);
  }, [boardId]);

  const mentionNames = React.useMemo(
    () => new Set(assignees.map((assignee) => `@${assignee.name}`)),
    [assignees],
  );

  const highlightPattern = React.useMemo(() => {
    const names = assignees
      .map((assignee) => assignee.name)
      .filter((name): name is string => Boolean(name))
      .toSorted((a, b) => b.length - a.length)
      .map(escapeRegExp);
    const parts: string[] = [];

    if (names.length > 0) parts.push(`@(?:${names.join("|")})`);
    parts.push("commit [0-9a-f]{7,40}");

    return new RegExp(`(${parts.join("|")})`, "g");
  }, [assignees]);

  const insertMention = (assignee: User) => {
    setContent((current) => {
      const separator = current === "" || current.endsWith(" ") ? "" : " ";

      return `${current}${separator}@${assignee.name} `;
    });
    textareaRef.current?.focus();
  };

  const insertCommit = (commit: GiteaCommitItem) => {
    setContent((current) => {
      const separator = current === "" || current.endsWith(" ") ? "" : " ";

      return `${current}${separator}commit ${commit.shortSha} `;
    });
    setShowCommits(false);
    textareaRef.current?.focus();
  };

  const toggleCommits = async () => {
    if (showCommits) {
      setShowCommits(false);
      return;
    }

    setShowCommits(true);
    if (commits.length > 0 || !boardId) return;

    setCommitsLoading(true);
    setCommitsError(null);
    try {
      const { data } = await api.get<{ commits: GiteaCommitItem[] }>(
        `/gitea/boards/${boardId}/commits`,
        { params: { limit: 15 } },
      );
      setCommits(data.commits ?? []);
    } catch (error) {
      setCommitsError(
        apiErrorMessage(error, "Gagal memuat commit dari Gitea"),
      );
    } finally {
      setCommitsLoading(false);
    }
  };

  const renderContent = (value: string): React.ReactNode => {
    return value.split(highlightPattern).map((part, index) => {
      if (mentionNames.has(part)) {
        return (
          <span key={index} className="font-medium text-brand-700">
            {part}
          </span>
        );
      }

      if (/^commit [0-9a-f]{7,40}$/.test(part)) {
        return (
          <span
            key={index}
            className="rounded bg-slate-100 px-1 font-mono text-[12px] text-slate-700"
          >
            {part}
          </span>
        );
      }

      return <React.Fragment key={index}>{part}</React.Fragment>;
    });
  };

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      await api.post(`/comments/card/${cardId}`, { content });
      setContent("");
      onReload?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengirim komentar"));
    } finally {
      setPosting(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    if (
      !(await confirm({
        title: "Hapus komentar ini?",
        description: "Komentar akan dihapus permanen.",
        confirmLabel: "Hapus komentar",
      }))
    )
      return;
    setDeletingId(commentId);
    try {
      await api.delete(`/comments/${commentId}`);
      onReload?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Gagal menghapus komentar"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      {assignees.length > 0 || boardId ? (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {assignees.length > 0 ? (
            <>
              <span className="text-[11px] font-medium text-slate-500">
                Tag assignee:
              </span>
              {assignees.map((assignee) => (
                <button
                  key={assignee.id}
                  type="button"
                  onClick={() => insertMention(assignee)}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-white py-0.5 pr-2 pl-0.5 text-[11px] text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
                  title={`Sisipkan @${assignee.name}`}
                >
                  <UserAvatar
                    name={assignee.name}
                    src={assignee.avatarUrl}
                    size="sm"
                    className="size-4"
                  />
                  {assignee.name}
                </button>
              ))}
            </>
          ) : null}
          {boardId ? (
            <button
              type="button"
              onClick={() => void toggleCommits()}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-[11px] text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
              title="Sisipkan referensi commit Gitea"
            >
              <GitCommitHorizontal size={12} />
              Tag commit
            </button>
          ) : null}
        </div>
      ) : null}

      {showCommits ? (
        <div className="mb-2 rounded-xl border border-border bg-slate-50 p-2">
          {commitsLoading ? (
            <p className="px-1 py-2 text-[11px] text-slate-400">
              Memuat commit dari Gitea...
            </p>
          ) : commitsError ? (
            <p className="px-1 py-2 text-[11px] text-red-600">
              {commitsError}
            </p>
          ) : commits.length === 0 ? (
            <p className="px-1 py-2 text-[11px] text-slate-400">
              Belum ada commit di repo board ini.
            </p>
          ) : (
            <ul className="max-h-48 space-y-0.5 overflow-y-auto">
              {commits.map((commit) => (
                <li key={commit.sha}>
                  <button
                    type="button"
                    onClick={() => insertCommit(commit)}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white"
                  >
                    <span className="mt-0.5 shrink-0 rounded bg-slate-200/70 px-1 font-mono text-[10px] text-slate-600">
                      {commit.shortSha}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-slate-700">
                        {commit.message}
                      </span>
                      {commit.author ? (
                        <span className="block truncate text-[10px] text-slate-400">
                          {commit.author}
                          {commit.branch ? ` · ${commit.branch}` : ""}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <form onSubmit={postComment} className="mb-4 flex gap-2">
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tulis komentar... tag assignee atau commit lewat tombol di atas"
          className="min-h-16 flex-1 resize-none"
          rows={2}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) postComment(e);
          }}
        />
        <Button
          type="submit"
          size="sm"
          disabled={posting || !content.trim()}
          className="self-end px-3"
          aria-label="Kirim komentar"
        >
          <Send size={14} />
        </Button>
      </form>

      <div className="space-y-3">
        {comments.length === 0 && (
          <p className="text-center text-sm text-slate-400">
            Belum ada komentar
          </p>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex gap-2">
            {c.user?.id ? (
              <Link
                href={`/profile/${c.user.id}`}
                className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                title={`Lihat profil ${c.user.name}`}
              >
                <UserAvatar
                  name={c.user.name}
                  src={c.user.avatarUrl}
                  size="sm"
                />
              </Link>
            ) : (
              <UserAvatar size="sm" />
            )}
            <div className="flex-1">
              <div className="flex items-baseline gap-2">
                {c.user?.id ? (
                  <Link
                    href={`/profile/${c.user.id}`}
                    className="text-sm font-medium text-slate-700 hover:text-brand-700 hover:underline"
                  >
                    {c.user.name}
                  </Link>
                ) : (
                  <span className="text-sm font-medium text-slate-700">
                    {c.user?.name}
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  {formatDistanceToNow(new Date(c.createdAt), {
                    addSuffix: true,
                    locale: idLocale,
                  })}
                </span>
                {c.user?.id === user?.id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteComment(c.id)}
                    disabled={deletingId === c.id}
                    className="ml-auto size-5 text-slate-300 hover:bg-transparent hover:text-red-500 [&_svg]:size-3"
                    title="Hapus komentar"
                  >
                    <Trash2 size={12} />
                  </Button>
                )}
              </div>
              <p className="mt-0.5 text-sm whitespace-pre-wrap text-slate-600">
                {renderContent(c.content)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
