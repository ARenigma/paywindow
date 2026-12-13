"use client";

type StepState = "done" | "current" | "todo";

function stepClass(state: StepState): string {
  switch (state) {
    case "done":
      return "quest-step quest-step-done";
    case "current":
      return "quest-step quest-step-current";
    case "todo":
      return "quest-step quest-step-todo";
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

export function QuestStrip({
  hasPool,
  hasViews,
  readyToClip,
}: {
  hasPool: boolean;
  hasViews: boolean;
  readyToClip: boolean;
}) {
  const poolState: StepState = hasPool ? "done" : "current";
  const viewsState: StepState = !hasPool
    ? "todo"
    : hasViews
      ? "done"
      : "current";
  const clipState: StepState = readyToClip
    ? "done"
    : hasPool && hasViews
      ? "current"
      : "todo";

  return (
    <ol className="quest-strip quest-strip-glass" aria-label="Your clip checklist">
      <li className={stepClass(poolState)}>
        <span className="quest-dot" aria-hidden />
        Pick a pool
      </li>
      <li className={stepClass(viewsState)}>
        <span className="quest-dot" aria-hidden />
        Set views
      </li>
      <li className={stepClass(clipState)} aria-current={clipState === "current" ? "step" : undefined}>
        <span className="quest-dot" aria-hidden />
        Check verdict
      </li>
    </ol>
  );
}