export type TaskStage = "todo" | "progress" | "review" | "done" | "other";

export const REVIEW_STATUS_TITLES = ["review / testing", "testing", "review"];

const STAGE_TITLES: Record<Exclude<TaskStage, "other">, string[]> = {
  todo: ["to do", "todo"],
  progress: ["in progress"],
  review: REVIEW_STATUS_TITLES,
  done: ["done"],
};

export function taskStage(title?: string | null): TaskStage {
  const value = (title ?? "").trim().toLowerCase();

  for (const [stage, titles] of Object.entries(STAGE_TITLES)) {
    if (titles.includes(value)) {
      return stage as TaskStage;
    }
  }

  return "other";
}

type StatusLike = { id: string; title: string };

/** Cari status board yang cocok dengan tahap tertentu. */
export function findStatusByStage<T extends StatusLike>(
  statuses: T[] | undefined,
  stage: TaskStage,
): T | undefined {
  if (!statuses || stage === "other") {
    return undefined;
  }

  const titles = STAGE_TITLES[stage];

  return statuses.find((status) =>
    titles.includes(status.title.trim().toLowerCase()),
  );
}
