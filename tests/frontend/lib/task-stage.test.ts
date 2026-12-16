import { describe, expect, it } from "vitest";

import { findStatusByStage, taskStage } from "@/lib/task-stage";

describe("taskStage", () => {
  it.each([
    ["To Do", "todo"],
    ["In Progress", "progress"],
    ["Review / Testing", "review"],
    ["Testing", "review"],
    ["Review", "review"],
    ["Done", "done"],
    ["Backlog", "other"],
    [undefined, "other"],
  ])("memetakan status %s ke tahap %s", (title, stage) => {
    expect(taskStage(title)).toBe(stage);
  });

  it("menemukan status board sesuai tahap", () => {
    const statuses = [
      { id: "s1", title: "To Do" },
      { id: "s2", title: "In Progress" },
      { id: "s3", title: "Review / Testing" },
      { id: "s4", title: "Done" },
    ];

    expect(findStatusByStage(statuses, "review")).toEqual({
      id: "s3",
      title: "Review / Testing",
    });
    expect(findStatusByStage(statuses, "other")).toBeUndefined();
    expect(findStatusByStage(undefined, "todo")).toBeUndefined();
  });
});
