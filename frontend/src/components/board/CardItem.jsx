// src/components/board/CardItem.jsx
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, MessageSquare, Paperclip, CheckSquare } from "lucide-react";
import Avatar from "../ui/Avatar";
import { format } from "date-fns";
import { id } from "date-fns/locale";

export default function CardItem({ card, onClick, dragDisabled }) {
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
      className={`rounded-lg border-l-4 bg-white p-2.5 shadow-sm transition duration-150 ease-smooth hover:-translate-y-0.5 hover:shadow-card-hover ${isDragging ? "shadow-lg ring-1 ring-brand-200" : ""} ${dragDisabled ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"} ${priorityColors[card.priority] || "border-l-blue-400"}`}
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

      <p className="break-words text-sm font-medium text-slate-800">
        {card.title}
      </p>

      {/* Meta */}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        {card.dueDate && (
          <span className="flex items-center gap-0.5">
            <Calendar size={11} />
            {format(new Date(card.dueDate), "d MMM", { locale: id })}
          </span>
        )}
        {card._count?.comments > 0 && (
          <span className="flex items-center gap-0.5">
            <MessageSquare size={11} /> {card._count.comments}
          </span>
        )}
        {card._count?.giteaLinks > 0 && (
          <span className="flex items-center gap-0.5">
            <Paperclip size={11} /> Gitea
          </span>
        )}
        {card.checklistItems?.length > 0 && (
          <span className="flex items-center gap-0.5">
            <CheckSquare size={11} />
            {card.checklistItems.filter((i) => i.isDone).length}/
            {card.checklistItems.length}
          </span>
        )}
      </div>

      {/* Assignees */}
      {card.assignees?.length > 0 && (
        <div className="mt-2 flex -space-x-1">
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

      {/* Time tracking */}
      {timeSeconds > 0 && (
        <span className="flex items-center gap-0.5">
          <Clock size={11} /> {Math.floor(timeSeconds / 3600)}h{" "}
          {Math.floor((timeSeconds % 3600) / 60)}m
        </span>
      )}
    </div>
  );
}
