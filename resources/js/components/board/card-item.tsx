"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Calendar,
  CheckSquare,
  GitBranch,
  MessageSquare,
  Paperclip,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { dueState } from "@/lib/due-date";
import type { Card } from "@/types";

const PRIORITY_BORDER: Record<string, string> = {
  low: "border-l-slate-300",
  normal: "border-l-blue-400",
  high: "border-l-orange-400",
  urgent: "border-l-red-500",
};

// Warna ring avatar pembuat menandai peran di workspace.
const CREATOR_RING: Record<string, string> = {
  owner: "ring-sky-400",
  admin: "ring-violet-400",
  member: "ring-slate-300",
};

const CREATOR_ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

export function CardItem({
  card,
  onClick,
  dragDisabled,
}: {
  card: Card;
  onClick: () => void;
  dragDisabled: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: "card" },
    disabled: dragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isDone = Boolean(card.isDone);
  const due = dueState(card.dueDate, { isDone });
  const isGitea = card.source === "gitea";
  const assignees = card.assignees ?? [];

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(dragDisabled ? {} : attributes)}
      {...(dragDisabled ? {} : listeners)}
      onClick={onClick}
      className={`rounded-xl border border-border border-l-[3px] bg-card p-3 shadow-[0_4px_14px_-10px_rgba(26,10,46,0.35)] transition-[border-color,box-shadow,opacity] hover:border-slate-300 hover:shadow-[0_8px_20px_-12px_rgba(26,10,46,0.3)] ${
        dragDisabled ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
      } ${PRIORITY_BORDER[card.priority] || "border-l-blue-400"} ${
        isDone ? "opacity-65" : ""
      }`}
    >
      {/* Labels */}
      {card.labels && card.labels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {card.labels.map((cl) => (
            <span
              key={cl.labelId}
              className="h-1.5 w-8 rounded-full"
              style={{ backgroundColor: cl.label?.color || "#cbd5e1" }}
            />
          ))}
        </div>
      )}

      <p
        className={`min-w-0 flex-1 text-[13.5px] leading-5 font-medium ${
          isDone ? "text-slate-400 line-through" : "text-slate-800"
        }`}
      >
        {card.title}
      </p>

      {/* Meta */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        {card.dueDate && (
          <span
            title={
              due === "overdue"
                ? `Lewat tenggat: ${format(new Date(card.dueDate), "d MMMM yyyy", { locale: idLocale })}`
                : `Tenggat: ${format(new Date(card.dueDate), "d MMMM yyyy", { locale: idLocale })}`
            }
            className={`flex items-center gap-0.5 ${
              due === "overdue"
                ? "font-medium text-red-600"
                : due === "today"
                  ? "font-medium text-amber-600"
                  : ""
            }`}
          >
            <Calendar size={11} />
            {format(new Date(card.dueDate), "d MMM", { locale: idLocale })}
            {due === "overdue" && (
              <span className="rounded bg-red-50 px-1 text-[10px] font-semibold tracking-wide uppercase text-red-600">
                Lewat
              </span>
            )}
            {due === "today" && (
              <span className="rounded bg-amber-50 px-1 text-[10px] font-semibold tracking-wide uppercase text-amber-700">
                Hari ini
              </span>
            )}
          </span>
        )}
        {(card._count?.comments ?? 0) > 0 && (
          <span className="flex items-center gap-0.5">
            <MessageSquare size={11} /> {card._count?.comments}
          </span>
        )}
        {(card._count?.giteaLinks ?? 0) > 0 && (
          <span className="flex items-center gap-0.5">
            <Paperclip size={11} /> Gitea
          </span>
        )}
        {(card.checklistItems?.length ?? 0) > 0 && (
          <span className="flex items-center gap-0.5">
            <CheckSquare size={11} />
            {card.checklistItems?.filter((i) => i.isDone).length}/
            {card.checklistItems?.length}
          </span>
        )}
      </div>

      {/* Footer: pembuat & pengerja */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isGitea ? (
            <span
              title="Dibuat otomatis dari issue Gitea"
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-100"
            >
              <GitBranch size={11} /> Gitea
            </span>
          ) : card.createdBy ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                title={`Dibuat oleh ${card.createdBy.name}${
                  card.creatorRole
                    ? ` (${CREATOR_ROLE_LABEL[card.creatorRole] ?? card.creatorRole})`
                    : ""
                }`}
                className={cn(
                  "inline-flex shrink-0 rounded-full ring-2 ring-offset-1 ring-offset-white",
                  CREATOR_RING[card.creatorRole ?? "member"] ?? "ring-slate-300",
                )}
              >
                <UserAvatar
                  name={card.createdBy.name}
                  src={card.createdBy.avatarUrl}
                  size="sm"
                />
              </span>
              <span className="min-w-0 truncate text-[11px] font-medium text-slate-500">
                {card.createdBy.name}
              </span>
            </span>
          ) : null}
        </div>

        {assignees.length > 0 && (
          <div className="flex shrink-0 -space-x-1.5">
            {assignees.slice(0, 4).map((assignee) => (
              <span
                key={assignee.userId}
                title={`Dikerjakan oleh ${assignee.user?.name ?? "user"}`}
                className="inline-flex rounded-full ring-2 ring-white"
              >
                <UserAvatar
                  name={assignee.user?.name}
                  src={assignee.user?.avatarUrl}
                  size="sm"
                />
              </span>
            ))}
            {assignees.length > 4 && (
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
                +{assignees.length - 4}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
