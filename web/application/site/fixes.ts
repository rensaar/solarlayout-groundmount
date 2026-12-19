import type {
  BlockerKind,
  Defect,
  DraftShape,
  Length,
  MatchCandidates,
  NotCandidateCause,
  OtherReason,
  Part,
  ShapeKind,
  SiteImport,
  SuggestedOutline,
} from "@/domain/site";

/**
 * What a shape's review panel offers for each of its problems, worked out
 * from the backend's facts only: the backend found the defect, measured it,
 * proposed the match and decides each answer. Lengths are in metres and
 * areas in square metres, as the library's fix panels take them.
 */
export type Fix =
  | {
      kind: "open-boundary";
      gap: number;
      limit: number;
      /** Its repair was undone, so the gap is not open for being over the limit (Q66). */
      undone?: true;
    }
  | {
      kind: "crossing";
      limit: number;
      parts: [CrossingPart, CrossingPart];
      /** Its repair was undone, so the loop is not there for being over the limit (Q66). */
      undone?: true;
    }
  | {
      kind: "repair-done";
      defect: Exclude<Defect["kind"], "other">;
      /** What was done; absent when the user kept a part of a boundary. */
      repair?: { kind: "gap"; gap: number } | { kind: "loop"; area: number };
    }
  | {
      kind: "other";
      reason?: Exclude<OtherReason, "loop-in-a-hole"> | "hole-cut-undone";
    }
  | { kind: "other"; reason: "loop-in-a-hole"; limit?: number }
  | {
      kind: "proposed-match";
      /** The plot or obstacle of the current revision. */
      land: string;
      overlap?: number;
      distance?: number;
    }
  | {
      kind: "joined-plot";
      /** The places of the first and the last point, in file order. */
      first: number;
      last: number;
      closing: number;
    };

export interface CrossingPart {
  /** Its index in the map's parts, which keeping it sends. */
  index: number;
  /** "A", as the map labels it. */
  letter: string;
  area: number;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The fixes for 1 shape: its defects, then its match, then a joined plot to check. */
export function fixesOf(facts: DraftShape, parts: readonly Part[] = []): Fix[] {
  const fixes = facts.defects.flatMap((it) => defectFix(it, parts));
  const match = facts.match;
  if (match?.state === "proposed")
    fixes.push({
      kind: "proposed-match",
      land: match.id,
      ...(match.overlap === undefined ? {} : { overlap: match.overlap }),
      ...(match.distance === undefined
        ? {}
        : { distance: match.distance.value }),
    });
  const [first] = facts.joinedFrom;
  const last = facts.joinedFrom.at(-1);
  // The backend names a joined plot to check with its notice (Q29, Q47).
  if (
    facts.notices.includes("joined-plot") &&
    first !== undefined &&
    last !== undefined &&
    facts.closingLength
  )
    fixes.push({
      kind: "joined-plot",
      first,
      last,
      closing: facts.closingLength.value,
    });
  return fixes;
}

function defectFix(defect: Defect, parts: readonly Part[]): Fix[] {
  if (defect.kind === "other") {
    if (defect.state !== "open") return [];
    if (defect.reason !== "loop-in-a-hole")
      return [
        { kind: "other", ...(defect.reason && { reason: defect.reason }) },
      ];
    // The API sends a loop limit only when a loop is the cause; without one,
    // the hole's edge encloses no area, and the panel says so (Q51).
    return [
      {
        kind: "other",
        reason: defect.reason,
        ...(defect.loopLimit && { limit: defect.loopLimit.value }),
      },
    ];
  }
  if (defect.state === "repaired" || defect.state === "resolved")
    return [doneFix(defect, defect.kind)];
  const undone = defect.state === "undone" ? ({ undone: true } as const) : {};
  switch (defect.kind) {
    case "gap":
      return defect.gap && defect.gapLimit
        ? [
            {
              kind: "open-boundary",
              gap: defect.gap.value,
              limit: defect.gapLimit.value,
              ...undone,
            },
          ]
        : [{ kind: "other" }];
    case "self-crossing": {
      const [a, b] = parts.map((part, index) => ({
        index,
        letter: LETTERS[index] ?? String(index + 1),
        area: part.area.value,
      }));
      return a && b && parts.length === 2 && defect.loopLimit
        ? [
            {
              kind: "crossing",
              limit: defect.loopLimit.value,
              parts: [a, b],
              ...undone,
            },
          ]
        : [{ kind: "other" }];
    }
    case "crossing-hole":
      // After its cut is undone, the shape can only be left out (Q44).
      return [{ kind: "other", reason: "hole-cut-undone" }];
  }
}

function doneFix(defect: Defect, kind: Exclude<Defect["kind"], "other">): Fix {
  if (kind === "gap" && defect.gap)
    return {
      kind: "repair-done",
      defect: "gap",
      repair: { kind: "gap", gap: defect.gap.value },
    };
  // A loop the import removed has its area; a part the user kept has none to show.
  if (kind === "self-crossing" && defect.state === "repaired" && defect.loop)
    return {
      kind: "repair-done",
      defect: "self-crossing",
      repair: { kind: "loop", area: defect.loop.value },
    };
  return { kind: "repair-done", defect: kind };
}

/** What a plot or obstacle of the current site is, for the words of choosing its match. */
export interface LandKind {
  use: "plot" | "obstacle";
  kind: ShapeKind;
}

/**
 * What a shape's tag says while another shape is chosen for a plot or
 * obstacle: a candidate's overlap or distance, or the API's cause for why it
 * is not one (A38).
 */
export type PickTag =
  | { cause: "overlap"; overlap: number; movesFrom?: string }
  | { cause: "distance"; distance: number; movesFrom?: string }
  | { cause: NotCandidateCause; limit?: Length };

/** The tag of [shape] while it may be chosen for [landId]; undefined when the API did not list it. */
export function pickTagOf(
  shape: Pick<DraftShape, "place" | "match">,
  landId: string,
  choices: MatchCandidates,
): PickTag | undefined {
  // Choosing a shape matched to another plot or obstacle moves the match:
  // that one is then removed, unless another shape is chosen for it.
  const other = shape.match?.id;
  const moves =
    other !== undefined && other !== landId ? { movesFrom: other } : {};
  const candidate = choices.candidates.find((it) => it.place === shape.place);
  if (candidate?.overlap !== undefined)
    return { cause: "overlap", overlap: candidate.overlap, ...moves };
  if (candidate?.distance !== undefined)
    return { cause: "distance", distance: candidate.distance.value, ...moves };
  const not = choices.notCandidates.find((it) => it.place === shape.place);
  return not && { cause: not.cause, ...(not.limit && { limit: not.limit }) };
}

/** The blockers that are about a shape. The others are about the draft. */
export const SHAPE_BLOCKERS: readonly string[] = [
  "open-defect",
  "unanswered-match",
  "no-type",
  "no-height",
] satisfies BlockerKind[];

/**
 * Where the user resolves what stops the confirmation: in the list of shapes
 * when a blocker is about a shape. With no plot yet, it is in the outlines
 * that can still be accepted, if there are any. Otherwise the summary says
 * what to do, because a list of shapes would be empty.
 */
export function resolvedIn(
  draft: SiteImport,
  outlines: readonly SuggestedOutline[],
): "shapes" | "outlines" | "summary" {
  const kinds = draft.readiness.blockers.map((it) => it.kind);
  if (kinds.some((kind) => SHAPE_BLOCKERS.includes(kind))) return "shapes";
  // A draft that is out of date can only be discarded.
  if (kinds.includes("out-of-date")) return "summary";
  return outlines.some((it) => !it.accepted && !it.cannotAccept)
    ? "outlines"
    : "summary";
}
