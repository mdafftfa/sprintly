import { describe, expect, it } from "vitest";

import { dueState, matchesDueFilter } from "@/lib/due-date";

const now = new Date(2026, 11, 15, 10, 0, 0);

describe("dueState", () => {
  it("menandai tenggat lewat untuk card yang belum selesai", () => {
    expect(dueState("2026-12-14T10:00:00", { now })).toBe("overdue");
  });

  it("menandai jatuh tempo hari ini", () => {
    expect(dueState("2026-12-15T08:00:00", { now })).toBe("today");
  });

  it("mengabaikan card selesai atau tanpa tanggal", () => {
    expect(dueState("2026-12-14T10:00:00", { now, isDone: true })).toBeNull();
    expect(dueState(null, { now })).toBeNull();
  });
});

describe("matchesDueFilter", () => {
  it("mengembalikan true bila tanpa filter", () => {
    expect(matchesDueFilter(null, "")).toBe(true);
  });

  it("memfilter card tanpa tenggat", () => {
    expect(matchesDueFilter(null, "none", { now })).toBe(true);
    expect(matchesDueFilter("2026-12-20T10:00:00", "none", { now })).toBe(
      false,
    );
  });

  it("memfilter lewat tenggat, hari ini, dan 7 hari ke depan", () => {
    expect(matchesDueFilter("2026-12-14T10:00:00", "overdue", { now })).toBe(
      true,
    );
    expect(matchesDueFilter("2026-12-15T08:00:00", "today", { now })).toBe(
      true,
    );
    expect(matchesDueFilter("2026-12-20T10:00:00", "week", { now })).toBe(
      true,
    );
    expect(matchesDueFilter("2026-12-25T10:00:00", "week", { now })).toBe(
      false,
    );
  });
});
