"use client";

import * as React from "react";
import {
  Calendar,
  Edit3,
  GitBranch,
  History,
  MessageSquare,
  Save,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import api from "@/lib/api";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActivityTimeline } from "@/components/card/activity-timeline";
import { ChecklistPanel } from "@/components/card/checklist-panel";
import { CommentList } from "@/components/card/comment-list";
import { GiteaPanel } from "@/components/card/gitea-panel";
import { TimeTrackingPanel } from "@/components/card/time-tracking-panel";
import type { Board, Card, Priority, TaskTab } from "@/types";

const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-slate-400",
  normal: "bg-blue-400",
  high: "bg-orange-500",
  urgent: "bg-red-500",
};

export function CardModal({
  card,
  board,
  onClose,
  onUpdated,
}: {
  card: Card | null;
  board: Board | null;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const [detail, setDetail] = React.useState<Card | null>(card);
  const [editingTitle, setEditingTitle] = React.useState(false);
  const [editingDesc, setEditingDesc] = React.useState(false);
  const [title, setTitle] = React.useState(card?.title || "");
  const [description, setDescription] = React.useState(
    card?.description || "",
  );
  const [activeTab, setActiveTab] = React.useState<TaskTab>("comments");
  const [savingField, setSavingField] = React.useState<string | null>(null);
  const { allUsers: members } = useWorkspaceMembers(board?.workspaceId);

  React.useEffect(() => {
    if (!card) return;
    setDetail(card);
    setTitle(card.title);
    setDescription(card.description || "");

    let active = true;
    api
      .get<{ card: Card }>(`/cards/${card.id}`)
      .then(({ data }) => {
        if (!active) return;
        setDetail(data.card);
        setTitle(data.card.title);
        setDescription(data.card.description || "");
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [card]);

  if (!card || !detail) return null;

  const reloadDetail = async () => {
    const { data } = await api.get<{ card: Card }>(`/cards/${card.id}`);
    setDetail(data.card);
  };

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
    if (!confirm("Hapus card ini?")) return;
    try {
      await api.delete(`/cards/${card.id}`);
      toast.success("Card dihapus");
      onClose();
      onUpdated?.();
    } catch {
      toast.error("Gagal menghapus");
    }
  };

  const updateDueDate = async (value: string) => {
    setSavingField("dueDate");
    try {
      const { data } = await api.patch<{ card: Card }>(`/cards/${card.id}`, {
        dueDate: value || null,
      });
      setDetail((d) => (d ? { ...d, dueDate: data.card.dueDate } : d));
      onUpdated?.();
    } catch {
      toast.error("Gagal memperbarui due date");
    } finally {
      setSavingField(null);
    }
  };

  const updatePriority = async (value: string) => {
    setSavingField("priority");
    try {
      const { data } = await api.patch<{ card: Card }>(`/cards/${card.id}`, {
        priority: value,
      });
      setDetail((d) => (d ? { ...d, priority: data.card.priority } : d));
      onUpdated?.();
    } catch {
      toast.error("Gagal memperbarui priority");
    } finally {
      setSavingField(null);
    }
  };

  const addAssignee = async (userId: string) => {
    if (!userId) return;
    try {
      await api.post(`/cards/${card.id}/assignees`, { userId });
      await reloadDetail();
      onUpdated?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menambahkan assignee",
      );
    }
  };

  const removeAssignee = async (userId: string) => {
    try {
      await api.delete(`/cards/${card.id}/assignees/${userId}`);
      await reloadDetail();
      onUpdated?.();
    } catch {
      toast.error("Gagal menghapus assignee");
    }
  };

  const toggleLabel = async (labelId: string, isAttached: boolean) => {
    try {
      if (isAttached) {
        await api.delete(`/cards/${card.id}/labels/${labelId}`);
      } else {
        await api.post(`/cards/${card.id}/labels`, { labelId });
      }
      onUpdated?.();
      await reloadDetail();
    } catch {
      toast.error("Gagal mengubah label");
    }
  };

  const availableMembers = members.filter(
    (m) => !detail.assignees?.some((a) => a.userId === m.id),
  );
  const boardLabels = board?.labels ?? [];

  return (
    <Modal
      open={!!card}
      onClose={onClose}
      size="lg"
      className="pt-0"
      bodyClassName="p-0"
    >
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex-1">
          {editingTitle ? (
            <div className="flex items-center gap-2">
              <Input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-lg font-semibold"
                onKeyDown={(e) => e.key === "Enter" && updateTitle()}
              />
              <Button onClick={updateTitle} size="icon" className="size-8">
                <Save size={16} />
              </Button>
              <Button
                onClick={() => setEditingTitle(false)}
                variant="ghost"
                size="icon"
                className="size-8"
              >
                <X size={16} />
              </Button>
            </div>
          ) : (
            <h2
              className="text-xl font-semibold text-slate-900"
              onDoubleClick={() => setEditingTitle(true)}
            >
              {detail.title}
            </h2>
          )}
          <p className="mt-1 text-xs text-slate-400">
            di status <strong>{detail.status?.title}</strong>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            onClick={deleteCard}
            variant="ghost"
            size="icon"
            className="text-red-500 hover:bg-red-50"
          >
            <Trash2 size={16} />
          </Button>
          <Button onClick={onClose} variant="ghost" size="icon">
            <X size={18} />
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row">
        {/* Main Content */}
        <div className="flex-1 p-6">
          {/* Labels */}
          {detail.labels && detail.labels.length > 0 && (
            <div className="mb-4">
              <Label>
                <Tag size={12} className="mr-1 inline" /> Label
              </Label>
              <div className="flex flex-wrap gap-1">
                {detail.labels.map((cl) => (
                  <span
                    key={cl.labelId}
                    className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: `${cl.label?.color}20`,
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
              <Label>Deskripsi</Label>
              {!editingDesc && (
                <Button
                  onClick={() => setEditingDesc(true)}
                  variant="ghost"
                  size="icon"
                  className="size-6 text-slate-400"
                >
                  <Edit3 size={12} />
                </Button>
              )}
            </div>
            {editingDesc ? (
              <div>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[100px] resize-y"
                  placeholder="Tambahkan deskripsi..."
                />
                <div className="mt-2 flex gap-2">
                  <Button onClick={updateDescription} size="sm">
                    <Save size={12} /> Simpan
                  </Button>
                  <Button
                    onClick={() => {
                      setDescription(detail.description || "");
                      setEditingDesc(false);
                    }}
                    variant="ghost"
                    size="sm"
                  >
                    Batal
                  </Button>
                </div>
              </div>
            ) : (
              <div
                className="min-h-[60px] rounded-lg bg-slate-50 p-3 text-sm text-slate-600 whitespace-pre-wrap"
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
            onReload={reloadDetail}
          />

          <TimeTrackingPanel cardId={card.id} />

          {/* Tabs */}
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as TaskTab)}
          >
            <TabsList>
              <TabsTrigger value="comments">
                <MessageSquare size={14} className="mr-1 inline" /> Komentar
              </TabsTrigger>
              <TabsTrigger value="gitea">
                <GitBranch size={14} className="mr-1 inline" /> Gitea
              </TabsTrigger>
              <TabsTrigger value="activity">
                <History size={14} className="mr-1 inline" /> Aktivitas
              </TabsTrigger>
            </TabsList>

            <TabsContent value="comments">
              <CommentList
                cardId={card.id}
                comments={detail.comments}
                onReload={reloadDetail}
              />
            </TabsContent>
            <TabsContent value="gitea">
              <GiteaPanel
                cardId={card.id}
                links={detail.giteaLinks}
                onReload={reloadDetail}
              />
            </TabsContent>
            <TabsContent value="activity">
              <ActivityTimeline cardId={card.id} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar */}
        <div className="w-full border-t border-slate-200 p-6 md:w-64 md:border-t-0 md:border-l">
          <div className="space-y-4">
            <div>
              <Label htmlFor="card-due-date">
                <Calendar size={12} className="mr-1 inline" /> Due Date
              </Label>
              <Input
                id="card-due-date"
                type="date"
                value={detail.dueDate ? detail.dueDate.slice(0, 10) : ""}
                onChange={(e) => updateDueDate(e.target.value)}
                disabled={savingField === "dueDate"}
              />
            </div>
            <div>
              <Label htmlFor="card-priority">
                <Tag size={12} className="mr-1 inline" /> Priority
              </Label>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    PRIORITY_DOT[detail.priority] || PRIORITY_DOT.normal
                  }`}
                />
                <NativeSelect
                  id="card-priority"
                  value={detail.priority}
                  onChange={(e) => updatePriority(e.target.value)}
                  disabled={savingField === "priority"}
                  className="text-sm"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </NativeSelect>
              </div>
            </div>
            <div>
              <Label>
                <Users size={12} className="mr-1 inline" /> Assignees
              </Label>
              <div className="mb-2 flex flex-wrap gap-1">
                {detail.assignees && detail.assignees.length > 0 ? (
                  detail.assignees.map((a) => (
                    <div
                      key={a.userId}
                      className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-1.5 pl-0.5 text-xs"
                    >
                      <UserAvatar
                        name={a.user?.name}
                        src={a.user?.avatarUrl}
                        size="sm"
                      />
                      <span className="text-slate-600">{a.user?.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeAssignee(a.userId)}
                        className="size-3.5 text-slate-400 hover:bg-transparent hover:text-red-500 [&_svg]:size-2.5"
                        title="Hapus assignee"
                      >
                        <X size={10} />
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">Belum ada</p>
                )}
              </div>
              {availableMembers.length > 0 && (
                <NativeSelect
                  value=""
                  onChange={(e) => addAssignee(e.target.value)}
                  className="text-xs"
                >
                  <option value="" disabled>
                    + Tambah assignee
                  </option>
                  {availableMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </div>
            {boardLabels.length > 0 && (
              <div>
                <Label>
                  <Tag size={12} className="mr-1 inline" /> Label Tersedia
                </Label>
                <div className="flex flex-wrap gap-1">
                  {boardLabels.map((label) => {
                    const isAttached = detail.labels?.some(
                      (cl) => cl.labelId === label.id,
                    );
                    return (
                      <Button
                        type="button"
                        key={label.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleLabel(label.id, !!isAttached)}
                        className={`h-auto rounded px-2 py-0.5 text-xs transition hover:bg-transparent ${
                          isAttached
                            ? "ring-2 ring-slate-400 ring-offset-1"
                            : "opacity-60 hover:opacity-100"
                        }`}
                        style={{
                          backgroundColor: `${label.color}20`,
                          color: label.color,
                        }}
                      >
                        {label.name}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
