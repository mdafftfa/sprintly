"use client";

import * as React from "react";
import { router } from "@inertiajs/react";
import {
  ArrowLeft,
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

import api, { apiErrorMessage } from "@/lib/api";
import { taskStage } from "@/lib/task-stage";
import { useConfirm } from "@/components/ui/confirm-dialog";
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
import { CardAttachments } from "@/components/card/card-attachments";
import { ChecklistPanel } from "@/components/card/checklist-panel";
import { CommentList } from "@/components/card/comment-list";
import { ApprovalPanel } from "@/components/card/approval-panel";
import { ReviewPanel } from "@/components/card/review-panel";
import { CardStatusStepper } from "@/components/card/status-stepper";
import { TimeTrackingPanel } from "@/components/card/time-tracking-panel";
import type { Board, Card, Priority, TaskTab } from "@/types";

const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-slate-400",
  normal: "bg-blue-400",
  high: "bg-orange-500",
  urgent: "bg-red-500",
};

const CREATOR_ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

export function CardModal({
  card,
  board,
  onClose,
  onUpdated,
  variant = "modal",
  canManage = true,
  canDelete = false,
  canManageAssignees = false,
}: {
  card: Card | null;
  board: Board | null;
  onClose: () => void;
  onUpdated?: () => void;
  variant?: "modal" | "page";
  canManage?: boolean;
  canDelete?: boolean;
  canManageAssignees?: boolean;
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
  const [deleting, setDeleting] = React.useState(false);
  const confirm = useConfirm();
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

  const backToBoard = () => {
    const boardId = board?.id ?? detail?.status?.boardId;
    router.visit(boardId ? `/board/${boardId}` : "/dashboard");
  };

  const closeOrBack = () => {
    if (variant === "page") {
      backToBoard();
      return;
    }

    onClose();
  };

  const deleteCard = async () => {
    if (
      !(await confirm({
        title: "Hapus card ini?",
        description:
          "Card beserta komentar, checklist, dan riwayatnya dipindahkan ke Arsip. Bisa dipulihkan dari halaman Arsip workspace.",
        confirmLabel: "Hapus card",
      }))
    )
      return;

    setDeleting(true);

    try {
      await api.delete(`/cards/${card.id}`);
      toast.success("Card diarsipkan. Pulihkan kapan saja dari halaman Arsip.");

      if (variant === "page") {
        backToBoard();
      } else {
        onUpdated?.();
        onClose();
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menghapus card"));
    } finally {
      setDeleting(false);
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
    if (!userId || !canManageAssignees) return;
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
    if (!canManageAssignees) return;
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
  const creatorId = detail.createdBy?.id ?? null;
  const boardLabels = board?.labels ?? [];
  const isPage = variant === "page";
  const pageCard =
    "rounded-2xl border border-border bg-card shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]";
  const pageSection = `${pageCard} p-5 sm:p-6`;
  const propertyCard = isPage
    ? `${pageCard} p-4`
    : "rounded-xl border border-border bg-white p-3";

  const content = (
    <>
      {/* Header */}
      <div className={isPage ? `${pageCard} overflow-hidden` : ""}>
      <div className="flex items-start justify-between gap-4 border-b border-border bg-linear-to-br from-brand-50/70 via-white to-white px-5 py-5 sm:px-6">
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
              className="font-display text-2xl leading-tight font-semibold tracking-[-0.01em] text-slate-900"
              onDoubleClick={() => setEditingTitle(true)}
              title="Klik dua kali untuk mengubah judul"
            >
              {detail.title}
            </h2>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-100">
              <span className="size-1.5 rounded-full bg-brand-500" />
              {detail.status?.title}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
            {detail.source === "gitea" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 ring-1 ring-emerald-100">
                <GitBranch size={12} /> Dari issue Gitea
              </span>
            ) : detail.createdBy ? (
              <span className="inline-flex items-center gap-1.5">
                <UserAvatar
                  name={detail.createdBy.name}
                  src={detail.createdBy.avatarUrl}
                  size="sm"
                />
                <span>
                  Dibuat oleh <strong>{detail.createdBy.name}</strong>
                  {detail.creatorRole
                    ? ` · ${CREATOR_ROLE_LABEL[detail.creatorRole] ?? detail.creatorRole}`
                    : ""}
                </span>
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canDelete ? (
            <Button
              onClick={deleteCard}
              loading={deleting}
              variant="outline"
              size="sm"
              className="gap-1.5 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              title="Arsipkan card ini"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Hapus</span>
            </Button>
          ) : null}
          <Button
            onClick={closeOrBack}
            variant="ghost"
            size="sm"
            className="gap-1.5 text-slate-600"
            title={variant === "page" ? "Kembali ke board" : "Tutup"}
          >
            {variant === "page" ? (
              <>
                <ArrowLeft size={15} />
                <span className="hidden sm:inline">Kembali</span>
              </>
            ) : (
              <X size={18} />
            )}
          </Button>
        </div>
      </div>

      {isPage ? (
        <CardStatusStepper
          statuses={board?.statuses}
          currentStatusId={detail.status?.id}
          currentTitle={detail.status?.title}
          bordered={false}
        />
      ) : null}
      </div>

      {!isPage ? (
        <CardStatusStepper
          statuses={board?.statuses}
          currentStatusId={detail.status?.id}
          currentTitle={detail.status?.title}
        />
      ) : null}

      <div className={isPage ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]" : "grid lg:grid-cols-[minmax(0,1fr)_19rem]"}>
        {/* Main Content */}
        <div className={isPage ? "min-w-0 space-y-4" : "min-w-0 p-5 sm:p-6"}>
          <div className={isPage ? pageSection : ""}>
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
          <div className={isPage ? "" : "mb-4"}>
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
          </div>

          {["review / testing", "testing", "review"].includes(
            (detail.status?.title ?? "").toLowerCase(),
          ) ? (
            <ReviewPanel
              cardId={card.id}
              onChanged={() => {
                void reloadDetail();
                onUpdated?.();
              }}
            />
          ) : null}

          <div className={isPage ? `${pageSection} [&>*]:mb-0` : ""}>
            <ChecklistPanel
              cardId={card.id}
              boardId={board?.id}
              items={detail.checklistItems}
              canLinkCommit={taskStage(detail.status?.title) === "progress"}
              onReload={async () => {
                await reloadDetail();
                onUpdated?.();
              }}
            />
          </div>

          {taskStage(detail.status?.title) === "progress" ? (
            <div className={isPage ? `${pageSection} [&>*]:mb-0` : ""}>
              <TimeTrackingPanel cardId={card.id} />
            </div>
          ) : null}

          {/* Tabs */}
          <div className={isPage ? pageSection : ""}>
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as TaskTab)}
          >
            <TabsList>
              <TabsTrigger value="comments">
                <MessageSquare size={14} className="mr-1 inline" /> Komentar
              </TabsTrigger>
              <TabsTrigger value="activity">
                <History size={14} className="mr-1 inline" /> Aktivitas
              </TabsTrigger>
              <TabsTrigger value="assignees">
                <Users size={14} className="mr-1 inline" /> Assignees
              </TabsTrigger>
            </TabsList>

            <TabsContent value="comments">
              <CardAttachments
                cardId={card.id}
                attachments={detail.attachments ?? []}
                canManage={canManage}
                onReload={reloadDetail}
              />
              <CommentList
                cardId={card.id}
                boardId={board?.id ?? detail.status?.boardId}
                comments={detail.comments}
                assignees={(detail.assignees ?? [])
                  .map((assignee) => assignee.user)
                  .filter((assignee): assignee is NonNullable<typeof assignee> => Boolean(assignee))}
                onReload={reloadDetail}
              />
            </TabsContent>
            <TabsContent value="activity">
              <ActivityTimeline cardId={card.id} />
            </TabsContent>
            <TabsContent value="assignees">
              <ApprovalPanel
                cardId={card.id}
                onChanged={() => {
                  void reloadDetail();
                  onUpdated?.();
                }}
              />
            </TabsContent>
          </Tabs>
          </div>
        </div>

        {/* Sidebar */}
        <div className={isPage ? "" : "border-t border-border p-5 lg:border-t-0 lg:border-l"}>
          <div className={isPage ? "space-y-4 lg:sticky lg:top-4" : "space-y-3 lg:sticky lg:top-4"}>
            <div className={propertyCard}>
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
            <div className={propertyCard}>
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
            <div className={propertyCard}>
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
                      {canManageAssignees && a.userId !== creatorId && (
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
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">Belum ada</p>
                )}
              </div>
              {canManageAssignees && availableMembers.length > 0 && (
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
              <div className={propertyCard}>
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
    </>
  );

  if (variant === "page") {
    return <div className="space-y-4">{content}</div>;
  }

  return (
    <Modal
      open={!!card}
      onClose={onClose}
      size="lg"
      className="pt-0"
      bodyClassName="p-0"
    >
      {content}
    </Modal>
  );
}
