"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import type { Comment } from "@/types";

export function CommentList({
  cardId,
  comments = [],
  onReload,
}: {
  cardId: string;
  comments?: Comment[];
  onReload?: () => void;
}) {
  const { user } = useAuth();
  const [content, setContent] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      await api.post(`/comments/card/${cardId}`, { content });
      setContent("");
      onReload?.();
    } catch {
      toast.error("Gagal mengirim komentar");
    } finally {
      setPosting(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    if (!confirm("Hapus komentar ini?")) return;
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
      <form onSubmit={postComment} className="mb-4 flex gap-2">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tulis komentar..."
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
                {c.content}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
