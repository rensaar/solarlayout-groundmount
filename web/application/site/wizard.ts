import type {
  DraftShape,
  ImportProgress,
  Overlap,
  SuggestedOutline,
} from "@/domain/site";
import { toSolveOf } from "./overlaps";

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
 * answered. The backend says which are done.
 */
export function stepsOf(progress: ImportProgress): Step[] {
  const { boundaryDone, obstaclesChecked } = progress;
  const { questionsOpen, questionsAnswered } = progress;
  const steps: Omit<Step, "open">[] = [
    { id: "boundary", done: boundaryDone },
    { id: "obstacles", done: obstaclesChecked },
    ...(questionsOpen.length + questionsAnswered > 0
      ? [{ id: "questions" as const, done: questionsOpen.length === 0 }]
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
  /** 2 plots that overlap, which the user has to solve. */
  | { kind: "overlap"; overlap: Overlap }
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
  overlaps: readonly Overlap[],
): BoundaryView {
  const fix = areasToFix[0] ?? plotsToFix[0];
  if (fix) return { kind: "fix", place: fix.place };
  const [overlap] = toSolveOf(overlaps);
  if (overlap) return { kind: "overlap", overlap };
  const accepted = new Set(
    outlines.filter((it) => it.accepted).map((it) => it.place),
  );
  const plots = shapes.filter((it) => it.mark === "plot");
  if (plots.some((it) => !accepted.has(it.place))) return { kind: "choose" };
  if (outlines.length > 0) return { kind: "suggestions" };
  const joined = shapes.find((it) => it.notices.includes("joined-plot"));
  return joined ? { kind: "join", place: joined.place } : { kind: "none" };
}
