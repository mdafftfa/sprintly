// src/components/card/CardModal.jsx
import { useState, useEffect } from "react";
import {
  X,
  Calendar,
  Tag,
  Users,
  MessageSquare,
  GitBranch,
  History,
  Archive,
  Edit3,
  Save,
} from "lucide-react";
import api from "../../services/api";
import Avatar from "../ui/Avatar";
import GiteaPanel from "./GiteaPanel";
import CommentList from "./CommentList";
import ActivityTimeline from "./ActivityTimeline";
import ChecklistPanel from "./ChecklistPanel";
import toast from "react-hot-toast";
import { useWorkspaceMembers } from "../../hooks/useWorkspaceMembers";
import { useConfirm } from "../../contexts/ConfirmContext";
import { joinCounts } from "../../utils/joinCounts";

const PRIORITY_DOT = {
  low: "bg-slate-400",
  normal: "bg-blue-400",
  high: "bg-orange-500",
  urgent: "bg-red-500",
};

export default function CardModal({ card, board, onClose, onUpdated }) {
  const [detail, setDetail] = useState(card);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [title, setTitle] = useState(card?.title || "");
  const [description, setDescription] = useState(card?.description || "");
  const [activeTab, setActiveTab] = useState("comments");
  const [savingField, setSavingField] = useState(null);
  const { allUsers: members } = useWorkspaceMembers(board?.workspaceId);
  const confirm = useConfirm();

  useEffect(() => {
    if (!card) return;
    const fetchDetail = async () => {
      try {
        const { data } = await api.get(`/cards/${card.id}`);
        setDetail(data.card);
        setTitle(data.card.title);
        setDescription(data.card.description || "");
      } catch {}
    };
    fetchDetail();
  }, [card]);

  if (!card || !detail) return null;

  const updateTitle = async () => {
    if (!title.trim()) return;
    try {
      await api.patch(`/cards/${card.id}`, { title });
      setEditingTitle(false);
      onUpdated?.();
      toast.success("Judul diperbarui");
    } catch {
      toast.error("Gagal");
    }
  };

  const updateDescription = async () => {
    try {
      await api.patch(`/cards/${card.id}`, { description });
      setEditingDesc(false);
      onUpdated?.();
    } catch {
      toast.error("Gagal");
    }
  };

  const deleteCard = async () => {
    // Isi card-nya sudah ada di `detail`, jadi hitungannya tidak perlu request
    // tambahan ke server.
    const extras = joinCounts([
      ["komentar", detail.comments?.length],
      ["item checklist", detail.checklistItems?.length],
      ["tautan issue Gitea", detail.giteaLinks?.length],
    ]);

    // Hapus = arsipkan. Isi card (komentar, checklist, tautan issue) tetap
    // tersimpan dan bisa dipulihkan dari tombol Arsip di Dashboard.
    const ok = await confirm({
      title: "Arsipkan card ini?",
      description: extras
        ? `Card ini punya ${extras}. Semuanya ikut tersimpan di arsip dan bisa dipulihkan dari tombol Arsip di Dashboard.`
        : "Card dipindahkan ke arsip, bukan dihapus. Kamu bisa memulihkannya dari tombol Arsip di Dashboard.",
      confirmLabel: "Arsipkan card",
      tone: "primary",
    });
    if (!ok) return;
    try {
      await api.delete(`/cards/${card.id}`);
      toast.success("Card diarsipkan");
      onClose();
      onUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal mengarsipkan card");
    }
  };

  const updateDueDate = async (value) => {
    setSavingField("dueDate");
    try {
      const { data } = await api.patch(`/cards/${card.id}`, {
        dueDate: value || null,
      });
      setDetail((d) => ({ ...d, dueDate: data.card.dueDate }));
      onUpdated?.();
    } catch {
      toast.error("Gagal memperbarui due date");
    } finally {
      setSavingField(null);
    }
  };

  const updatePriority = async (value) => {
    setSavingField("priority");
    try {
      const { data } = await api.patch(`/cards/${card.id}`, {
        priority: value,
      });
      setDetail((d) => ({ ...d, priority: data.card.priority }));
      onUpdated?.();
    } catch {
      toast.error("Gagal memperbarui priority");
    } finally {
      setSavingField(null);
    }
  };

  const addAssignee = async (userId) => {
    if (!userId) return;
    try {
      await api.post(`/cards/${card.id}/assignees`, { userId });
      const { data } = await api.get(`/cards/${card.id}`);
      setDetail(data.card);
      onUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menambahkan assignee");
    }
  };

  const removeAssignee = async (userId) => {
    try {
      await api.delete(`/cards/${card.id}/assignees/${userId}`);
      const { data } = await api.get(`/cards/${card.id}`);
      setDetail(data.card);
      onUpdated?.();
    } catch {
      toast.error("Gagal menghapus assignee");
    }
  };

  const toggleLabel = async (labelId, isAttached) => {
    try {
      if (isAttached) {
        // Find cardLabel to remove
        await api.delete(`/cards/${card.id}/labels/${labelId}`);
      } else {
        await api.post(`/cards/${card.id}/labels`, { labelId });
      }
      onUpdated?.();
      const { data } = await api.get(`/cards/${card.id}`);
      setDetail(data.card);
    } catch {
      toast.error("Gagal mengubah label");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center overflow-y-auto overscroll-contain bg-slate-900/40 p-0 sm:items-start sm:p-4 sm:pt-[8vh]">
      <div className="relative flex min-h-full w-full max-w-4xl flex-col bg-white sm:min-h-0 sm:rounded-lg sm:border sm:border-slate-200 sm:shadow-modal">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input text-lg font-semibold"
                  onKeyDown={(e) => e.key === "Enter" && updateTitle()}
                />
                <button onClick={updateTitle} className="btn-primary p-1.5">
                  <Save size={16} />
                </button>
                <button
                  onClick={() => setEditingTitle(false)}
                  className="btn-ghost p-1.5"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <h2
                className="break-words text-xl font-semibold tracking-tight text-slate-900"
                onDoubleClick={() => setEditingTitle(true)}
              >
                {detail.title}
              </h2>
            )}
            <p className="mt-1 text-xs text-slate-400">
              di list <strong>{detail.list?.title}</strong>
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={deleteCard}
              className="flex h-10 w-10 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Arsipkan card"
              title="Arsipkan card"
            >
              <Archive size={16} />
            </button>
            <button
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row">
          {/* Main Content */}
          <div className="flex-1 p-4 sm:p-6">
            {/* Labels */}
            {detail.labels?.length > 0 && (
              <div className="mb-4">
                <p className="label">
                  <Tag size={16} className="mr-1 inline" /> Label
                </p>
                <div className="flex flex-wrap gap-1">
                  {detail.labels.map((cl) => (
                    <span
                      key={cl.labelId}
                      className="badge"
                      style={{
                        backgroundColor: cl.label?.color + "20",
                        color: cl.label?.color,
                      }}
                    >
                      {cl.label?.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="mb-4">
              <div className="mb-1 flex items-center justify-between">
                <p className="label">Deskripsi</p>
                {!editingDesc && (
                  <button
                    onClick={() => setEditingDesc(true)}
                    className="btn-ghost p-1 text-xs text-slate-400"
                  >
                    <Edit3 size={16} />
                  </button>
                )}
              </div>
              {editingDesc ? (
                <div>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="input min-h-[100px] resize-y"
                    placeholder="Tambahkan deskripsi..."
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={updateDescription}
                      className="btn-primary text-xs"
                    >
                      <Save size={16} /> Simpan
                    </button>
                    <button
                      onClick={() => {
                        setDescription(detail.description || "");
                        setEditingDesc(false);
                      }}
                      className="btn-ghost text-xs"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="min-h-[60px] rounded-lg bg-slate-50 p-3 text-sm text-slate-600"
                  onDoubleClick={() => setEditingDesc(true)}
                >
                  {detail.description || (
                    <span className="text-slate-400 italic">
                      Klik untuk menambah deskripsi...
                    </span>
                  )}
                </div>
              )}
            </div>

            <ChecklistPanel
              cardId={card.id}
              items={detail.checklistItems}
              onReload={async () => {
                const { data } = await api.get(`/cards/${card.id}`);
                setDetail(data.card);
              }}
            />

            {/* Tabs */}
            <div className="mb-3 border-b border-slate-200">
              <div className="flex gap-4 overflow-x-auto">
                <button
                  onClick={() => setActiveTab("comments")}
                  className={`whitespace-nowrap border-b-2 py-2 text-sm font-medium transition ${activeTab === "comments" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}
                >
                  <MessageSquare size={16} className="mr-1 inline" /> Komentar
                </button>
                <button
                  onClick={() => setActiveTab("gitea")}
                  className={`whitespace-nowrap border-b-2 py-2 text-sm font-medium transition ${activeTab === "gitea" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}
                >
                  <GitBranch size={16} className="mr-1 inline" /> Gitea
                </button>
                <button
                  onClick={() => setActiveTab("activity")}
                  className={`whitespace-nowrap border-b-2 py-2 text-sm font-medium transition ${activeTab === "activity" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}
                >
                  <History size={16} className="mr-1 inline" /> Aktivitas
                </button>
              </div>
            </div>

            {activeTab === "comments" && (
              <CommentList
                cardId={card.id}
                comments={detail.comments}
                onReload={async () => {
                  const { data } = await api.get(`/cards/${card.id}`);
                  setDetail(data.card);
                }}
              />
            )}
            {activeTab === "gitea" && (
              <GiteaPanel
                cardId={card.id}
                links={detail.giteaLinks}
                onReload={async () => {
                  const { data } = await api.get(`/cards/${card.id}`);
                  setDetail(data.card);
                }}
              />
            )}
            {activeTab === "activity" && <ActivityTimeline cardId={card.id} />}
          </div>

          {/* Sidebar */}
          <div className="w-full border-t border-slate-200 p-4 sm:p-6 md:w-64 md:border-l md:border-t-0">
            <div className="space-y-4">
              <div>
                <p className="label">
                  <Calendar size={16} className="mr-1 inline" /> Tenggat
                </p>
                <input
                  type="date"
                  value={detail.dueDate ? detail.dueDate.slice(0, 10) : ""}
                  onChange={(e) => updateDueDate(e.target.value)}
                  disabled={savingField === "dueDate"}
                  className="input text-sm"
                />
              </div>
              <div>
                <p className="label">
                  <Tag size={16} className="mr-1 inline" /> Prioritas
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[detail.priority] || PRIORITY_DOT.normal}`}
                  />
                  <select
                    value={detail.priority}
                    onChange={(e) => updatePriority(e.target.value)}
                    disabled={savingField === "priority"}
                    className="input text-sm"
                  >
                    <option value="low">Rendah</option>
                    <option value="normal">Normal</option>
                    <option value="high">Tinggi</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <p className="label">
                  <Users size={16} className="mr-1 inline" /> Assignees
                </p>
                <div className="mb-2 flex flex-wrap gap-1">
                  {detail.assignees?.length > 0 ? (
                    detail.assignees.map((a) => (
                      <div
                        key={a.userId}
                        className="flex items-center gap-1 rounded-md bg-slate-100 py-1 pl-1 pr-1.5 text-xs"
                      >
                        <Avatar
                          name={a.user?.name}
                          src={a.user?.avatarUrl}
                          size="sm"
                        />
                        <span className="max-w-[8rem] truncate text-slate-600">
                          {a.user?.name}
                        </span>
                        <button
                          onClick={() => removeAssignee(a.userId)}
                          className="shrink-0 rounded-md p-2 text-slate-400 hover:bg-slate-200 hover:text-red-500"
                          title="Hapus assignee"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">Belum ada assignee.</p>
                  )}
                </div>
                {(() => {
                  const availableMembers = members.filter(
                    (m) => !detail.assignees?.some((a) => a.userId === m.id),
                  );
                  if (availableMembers.length === 0) return null;
                  return (
                    <select
                      value=""
                      onChange={(e) => addAssignee(e.target.value)}
                      className="input text-xs"
                    >
                      <option value="" disabled>
                        + Tambah assignee
                      </option>
                      {availableMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  );
                })()}
              </div>
              <div>
                <p className="label">
                  <Tag size={16} className="mr-1 inline" /> Label Tersedia
                </p>
                {board?.labels?.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {board.labels.map((label) => {
                      const isAttached = detail.labels?.some(
                        (cl) => cl.labelId === label.id,
                      );
                      return (
                        <button
                          key={label.id}
                          onClick={() => toggleLabel(label.id, isAttached)}
                          className={`rounded px-2 py-0.5 text-xs transition ${isAttached ? "ring-2 ring-offset-1 ring-slate-400" : "opacity-60 hover:opacity-100"}`}
                          style={{
                            backgroundColor: label.color + "20",
                            color: label.color,
                          }}
                        >
                          {label.name}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">
                    Belum ada label. Buat lewat tombol Label di board.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
