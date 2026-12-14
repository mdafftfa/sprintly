"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import type { Comment, User } from "@/types";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function CommentList({
  cardId,
  comments = [],
  assignees = [],
  onReload,
}: {
  cardId: string;
  comments?: Comment[];
  assignees?: User[];
  onReload?: () => void;
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [content, setContent] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const mentionPattern = React.useMemo(() => {
    const names = assignees
      .map((assignee) => assignee.name)
      .filter((name): name is string => Boolean(name))
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp);

    return names.length > 0
      ? new RegExp(`(@(?:${names.join("|")}))`, "g")
      : null;
  }, [assignees]);

  const insertMention = (assignee: User) => {
    setContent((current) => {
      const separator = current === "" || current.endsWith(" ") ? "" : " ";

      return `${current}${separator}@${assignee.name} `;
    });
    textareaRef.current?.focus();
  };

  const renderContent = (value: string): React.ReactNode => {
    if (mentionPattern === null) {
      return value;
    }

    const knownMentions = new Set(
      assignees.map((assignee) => `@${assignee.name}`),
    );

    return value
      .split(mentionPattern)
      .map((part, index) =>
        knownMentions.has(part) ? (
          <span key={index} className="font-medium text-brand-700">
            {part}
          </span>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        ),
      );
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
      {assignees.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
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
        </div>
      ) : null}

      <form onSubmit={postComment} className="mb-4 flex gap-2">
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tulis komentar... tag assignee lewat tombol di atas"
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
            <UserAvatar name={c.user?.name} src={c.user?.avatarUrl} size="sm" />
            <div className="flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-medium text-slate-700">
                  {c.user?.name}
                </span>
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
