import type {
  DraftShape,
  ImportProgress,
  SuggestedOutline,
} from "@/domain/site";

// Where an import is in its steps. The backend says what is done and what is
// left (ImportProgress); this only turns that into screens.

export type StepId = "boundary" | "obstacles" | "questions" | "check";

export interface Step {
  id: StepId;
  done: boolean;
  /** Every step before it is done, so it can be gone to. */
  open: boolean;
}

/**
 * The steps in order. Questions is one only when there are some, open or
 * answered. A plot's problem is about the boundary, so it belongs to the
 * first step.
 */
export function stepsOf(progress: ImportProgress): Step[] {
  const { areasToFix, plotsAccepted, plotsToFix, obstaclesChecked } = progress;
  const { questionsOpen, questionsAnswered } = progress;
  const steps: Omit<Step, "open">[] = [
    {
      id: "boundary",
      done:
        plotsAccepted > 0 && areasToFix.length === 0 && plotsToFix.length === 0,
    },
    { id: "obstacles", done: obstaclesChecked },
    ...(questionsOpen + questionsAnswered > 0
      ? [{ id: "questions" as const, done: questionsOpen === 0 }]
      : []),
    { id: "check", done: false },
  ];
  return steps.map((step, i) => ({
    ...step,
    open: steps.slice(0, i).every((it) => it.done),
  }));
}

/** The step the user went to while it is open, else the first that is not finished. */
export function currentStep(steps: readonly Step[], chosen?: StepId): StepId {
  if (chosen && steps.some((it) => it.id === chosen && it.open)) return chosen;
  return steps.find((it) => !it.done)?.id ?? "check";
}

export type BoundaryView =
  /** A problem in an area that is, or may be, the boundary. */
  | { kind: "fix"; place: number }
  | { kind: "suggestions" }
  /** A plot joined from the file's points, to check. */
  | { kind: "join"; place: number }
  | { kind: "choose" }
  | { kind: "none" };

/** What the boundary step asks first. */
export function boundaryView(
  shapes: readonly DraftShape[],
  outlines: readonly Pick<SuggestedOutline, "place" | "accepted">[],
  { areasToFix, plotsToFix }: Pick<ImportProgress, "areasToFix" | "plotsToFix">,
): BoundaryView {
  const fix = areasToFix[0] ?? plotsToFix[0];
  if (fix) return { kind: "fix", place: fix.place };
  const accepted = new Set(
    outlines.filter((it) => it.accepted).map((it) => it.place),
  );
  const plots = shapes.filter((it) => it.mark === "plot");
  if (plots.some((it) => !accepted.has(it.place))) return { kind: "choose" };
  if (outlines.length > 0) return { kind: "suggestions" };
  const joined = shapes.find((it) => it.notices.includes("joined-plot"));
  return joined ? { kind: "join", place: joined.place } : { kind: "none" };
}

export interface Question {
  kind: "defect" | "match";
  place: number;
}

/**
 * What only the user can answer, in the file's order, from the backend's
 * reasons on each shape. The plots to fix are asked in the boundary step.
 */
export function questionsOf(
  shapes: readonly DraftShape[],
  plotsToFix: ImportProgress["plotsToFix"],
): Question[] {
  const inBoundary = new Set(plotsToFix.map((it) => it.place));
  return shapes.flatMap(({ place, blockers }): Question[] => [
    ...(blockers.includes("open-defect") && !inBoundary.has(place)
      ? [{ kind: "defect" as const, place }]
      : []),
    ...(blockers.includes("unanswered-match")
      ? [{ kind: "match" as const, place }]
      : []),
  ]);
}
