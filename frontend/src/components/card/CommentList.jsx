// src/components/card/CommentList.jsx
import { useState } from "react";
import { Send, Trash2 } from "lucide-react";
import api from "../../services/api";
import Avatar from "../ui/Avatar";
import { formatDistanceToNow } from "date-fns";
import { id } from "date-fns/locale";
import toast from "react-hot-toast";
import { useAuth } from "../../contexts/AuthContext";
import { useConfirm } from "../../contexts/ConfirmContext";

export default function CommentList({ cardId, comments = [], onReload }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const postComment = async (e) => {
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

  const deleteComment = async (commentId) => {
    const ok = await confirm({
      title: "Hapus komentar ini?",
      description: "Komentar yang sudah dihapus tidak bisa dikembalikan.",
      confirmLabel: "Hapus komentar",
    });
    if (!ok) return;
    setDeletingId(commentId);
    try {
      await api.delete(`/comments/${commentId}`);
      onReload?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menghapus komentar");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <form onSubmit={postComment} className="mb-4 flex gap-2">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tulis komentar..."
          className="input flex-1 resize-none"
          rows={2}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) postComment(e);
          }}
        />
        <button
          type="submit"
          disabled={posting || !content.trim()}
          className="btn-primary self-end px-3"
        >
          <Send size={16} />
        </button>
      </form>

      <div className="space-y-3">
        {comments.length === 0 && (
          <p className="text-center text-sm text-slate-400">
            Belum ada komentar. Tulis komentar pertama di bawah.
          </p>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex gap-2">
            <Avatar name={c.user?.name} src={c.user?.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="min-w-0 truncate text-sm font-medium text-slate-700">
                  {c.user?.name}
                </span>
                <span className="shrink-0 font-mono tabular-nums text-xs text-slate-400">
                  {formatDistanceToNow(new Date(c.createdAt), {
                    addSuffix: true,
                    locale: id,
                  })}
                </span>
                {c.user?.id === user?.id && (
                  <button
                    onClick={() => deleteComment(c.id)}
                    disabled={deletingId === c.id}
                    className="ml-auto text-slate-300 hover:text-red-500"
                    title="Hapus komentar"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-600 whitespace-pre-wrap">
                {c.content}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
