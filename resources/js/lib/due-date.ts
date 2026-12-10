import { addDays, endOfDay, isSameDay, startOfDay } from "date-fns";

export const DUE_FILTER_OPTIONS = [
  { value: "overdue", label: "Lewat tenggat" },
  { value: "today", label: "Hari ini" },
  { value: "week", label: "7 hari ke depan" },
  { value: "none", label: "Tanpa tenggat" },
] as const;

export type DueFilter =
  | ""
  | (typeof DUE_FILTER_OPTIONS)[number]["value"];

function toDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Status tenggat untuk badge di card:
 * - "overdue" — sudah lewat dan card belum selesai
 * - "today"   — jatuh tempo hari ini dan belum selesai
 * - null      — tanpa tenggat, sudah selesai, atau masih jauh
 */
export function dueState(
  dueDate?: string | null,
  { now = new Date(), isDone = false }: { now?: Date; isDone?: boolean } = {},
): "overdue" | "today" | null {
  if (isDone) return null;
  const date = toDate(dueDate);
  if (!date) return null;
  if (date < startOfDay(now)) return "overdue";
  if (isSameDay(date, now)) return "today";
  return null;
}

export function matchesDueFilter(
  dueDate: string | null | undefined,
  filter: DueFilter,
  { now = new Date(), isDone = false }: { now?: Date; isDone?: boolean } = {},
) {
  if (!filter) return true;

  const date = toDate(dueDate);

  if (filter === "none") return !date;
  if (!date) return false;

  if (filter === "overdue") return !isDone && date < startOfDay(now);
  if (filter === "today") return isSameDay(date, now);
  if (filter === "week") {
    return date >= startOfDay(now) && date <= endOfDay(addDays(now, 7));
  }

  return true;
}
