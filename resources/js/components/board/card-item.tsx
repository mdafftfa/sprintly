"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Calendar,
  Check,
  CheckSquare,
  MessageSquare,
  Paperclip,
} from "lucide-react";

import { UserAvatar } from "@/components/ui/avatar";
import { dueState } from "@/lib/due-date";
import type { Card } from "@/types";

const PRIORITY_BORDER: Record<string, string> = {
  low: "border-l-slate-300",
  normal: "border-l-blue-400",
  high: "border-l-orange-400",
  urgent: "border-l-red-500",
};

export function CardItem({
  card,
  onClick,
  onToggleDone,
  dragDisabled,
}: {
  card: Card;
  onClick: () => void;
  onToggleDone: (card: Card, nextDone: boolean) => void;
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

      <div className="flex items-start gap-1.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={isDone}
          aria-label={isDone ? "Tandai belum selesai" : "Tandai selesai"}
          title={isDone ? "Tandai belum selesai" : "Tandai selesai"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone(card, !isDone);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-secondary hover:text-slate-700"
        >
          <span
            className={`flex size-4 items-center justify-center rounded-[4px] border transition-colors ${
              isDone
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-slate-300 bg-white"
            }`}
          >
            {isDone && <Check size={12} strokeWidth={3} />}
          </span>
        </button>
        <p
          className={`min-w-0 flex-1 text-[13.5px] leading-5 font-medium ${
            isDone ? "text-slate-400 line-through" : "text-slate-800"
          }`}
        >
          {card.title}
        </p>
      </div>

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

      {/* Assignees */}
      {card.assignees && card.assignees.length > 0 && (
        <div className="mt-2.5 flex -space-x-1">
          {card.assignees.slice(0, 4).map((a) => (
            <UserAvatar
              key={a.userId}
              name={a.user?.name}
              src={a.user?.avatarUrl}
              size="sm"
            />
          ))}
        </div>
      )}
    </div>
  );
}
