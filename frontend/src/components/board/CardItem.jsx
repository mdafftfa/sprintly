// src/components/board/CardItem.jsx
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar,
  MessageSquare,
  Paperclip,
  CheckSquare,
  Check,
} from "lucide-react";
import Avatar from "../ui/Avatar";
import { format } from "date-fns";
import { id } from "date-fns/locale";

export default function CardItem({ card, onClick, onToggleDone, dragDisabled }) {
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
    zIndex: isDragging ? 30 : undefined,
  };

  const isDone = Boolean(card.isDone);

  const priorityColors = {
    low: "border-l-slate-300",
    normal: "border-l-blue-400",
    high: "border-l-orange-400",
    urgent: "border-l-red-500",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(dragDisabled ? {} : attributes)}
      {...(dragDisabled ? {} : listeners)}
      onClick={onClick}
      className={`rounded-lg border border-slate-200 border-l-4 bg-white p-2 transition-colors duration-100 hover:border-slate-400 ${isDragging ? "ring-1 ring-brand-200" : ""} ${dragDisabled ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"} ${isDone ? "opacity-60" : ""} ${priorityColors[card.priority] || "border-l-blue-400"}`}
    >
      {/* Labels */}
      {card.labels?.length > 0 && (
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
        {/* Checkbox selesai. stopPropagation di pointerdown/click/keydown supaya
            tidak memicu drag-and-drop dan tidak membuka modal card. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={isDone}
          aria-label={isDone ? "Tandai belum selesai" : "Tandai selesai"}
          title={isDone ? "Tandai belum selesai" : "Tandai selesai"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone?.(card, !isDone);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="-my-2 -ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:m-0 sm:h-6 sm:w-6"
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded border ${
              isDone
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-slate-300 bg-white"
            }`}
          >
            {isDone && <Check size={12} strokeWidth={3} />}
          </span>
        </button>
        <p
          className={`min-w-0 flex-1 break-words text-sm font-medium ${
            isDone ? "text-slate-400 line-through" : "text-slate-800"
          }`}
        >
          {card.title}
        </p>
      </div>

      {/* Meta */}
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        {card.dueDate && (
          <span className="flex items-center gap-0.5 font-mono tabular-nums">
            <Calendar size={16} />
            {format(new Date(card.dueDate), "d MMM", { locale: id })}
          </span>
        )}
        {card._count?.comments > 0 && (
          <span className="flex items-center gap-0.5">
            <MessageSquare size={16} /> {card._count.comments}
          </span>
        )}
        {card._count?.giteaLinks > 0 && (
          <span className="flex items-center gap-0.5">
            <Paperclip size={16} /> Gitea
          </span>
        )}
        {card.checklistItems?.length > 0 && (
          <span className="flex items-center gap-0.5">
            <CheckSquare size={16} />
            {card.checklistItems.filter((i) => i.isDone).length}/
            {card.checklistItems.length}
          </span>
        )}
      </div>

      {/* Assignees */}
      {card.assignees?.length > 0 && (
        <div className="mt-1.5 flex -space-x-1">
          {card.assignees.slice(0, 4).map((a) => (
            <Avatar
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
