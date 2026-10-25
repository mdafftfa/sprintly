// src/utils/dueDate.js
import { addDays, endOfDay, isSameDay, startOfDay } from "date-fns";

// Opsi filter tenggat di toolbar board. Satu sumber untuk label & nilainya
// supaya select di BoardPage dan logika filter tidak bisa berbeda.
export const DUE_FILTER_OPTIONS = [
  { value: "overdue", label: "Lewat tenggat" },
  { value: "today", label: "Hari ini" },
  { value: "week", label: "7 hari ke depan" },
  { value: "none", label: "Tanpa tenggat" },
];

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Status tenggat sebuah card untuk badge di kartu:
 * - "overdue" — tanggalnya sudah lewat (sebelum hari ini) dan card belum selesai
 * - "today"   — jatuh tempo hari ini dan belum selesai
 * - null      — tidak ada tenggat, sudah selesai, atau masih jauh
 *
 * Card yang sudah selesai sengaja tidak pernah "overdue": pekerjaannya beres,
 * menandainya merah hanya bikin bising.
 */
export function dueState(dueDate, { now = new Date(), isDone = false } = {}) {
  if (isDone) return null;
  const date = toDate(dueDate);
  if (!date) return null;
  if (date < startOfDay(now)) return "overdue";
  if (isSameDay(date, now)) return "today";
  return null;
}

/**
 * Cocokkan tenggat card dengan filter toolbar. `filter` kosong = semua lolos.
 * "week" = hari ini sampai 7 hari ke depan (batas akhir hari, supaya card yang
 * jatuh tempo sore hari tetap ikut).
 */
export function matchesDueFilter(
  dueDate,
  filter,
  { now = new Date(), isDone = false } = {},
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
