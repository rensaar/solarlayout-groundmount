import type {
  Defect,
  DraftShape,
  MatchCandidate,
  OtherReason,
  Part,
  ShapeKind,
} from "@/domain/site";

/**
 * What a shape's review panel offers for each of its problems, worked out
 * from the backend's facts only: the backend found the defect, measured it,
 * proposed the match and decides each answer. Lengths are in metres and
 * areas in square metres, as the library's fix panels take them.
 */
export type Fix =
  | { kind: "open-boundary"; gap: number; limit: number }
  | {
      kind: "crossing";
      limit: number;
      parts: [CrossingPart, CrossingPart];
    }
  | {
      kind: "repair-done";
      defect: Exclude<Defect["kind"], "other">;
      /** What was done; absent when the user kept a part of a boundary. */
      repair?: { kind: "gap"; gap: number } | { kind: "loop"; area: number };
    }
  | { kind: "other"; reason?: Exclude<OtherReason, "loop-in-a-hole"> }
  | { kind: "other"; reason: "loop-in-a-hole"; limit: number }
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
  // Accepting a joined plot is marking it as a plot (Q29, Q47).
  if (
    first !== undefined &&
    last !== undefined &&
    facts.mark === undefined &&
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
    // TODO(rensaar-ui#77): without a loop over the limit, a ring has no
    // area, and the library's panel for this reason needs a limit (finding
    // 13), so it says only that the defect cannot be fixed here.
    return defect.loopLimit
      ? [
          {
            kind: "other",
            reason: defect.reason,
            limit: defect.loopLimit.value,
          },
        ]
      : [{ kind: "other" }];
  }
  if (defect.state !== "open") return [doneFix(defect, defect.kind)];
  switch (defect.kind) {
    case "gap":
      return defect.gap && defect.gapLimit
        ? [
            {
              kind: "open-boundary",
              gap: defect.gap.value,
              limit: defect.gapLimit.value,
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
        ? [{ kind: "crossing", limit: defect.loopLimit.value, parts: [a, b] }]
        : [{ kind: "other" }];
    }
    case "crossing-hole":
      // After its cut is undone, the shape can only be left out (Q44).
      return [{ kind: "other", reason: "hole-cannot-be-cut" }];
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

/** What a plot or obstacle of the current site is, for choosing its match. */
export interface LandKind {
  use: "plot" | "obstacle";
  kind: ShapeKind;
}

/**
 * What a shape's tag says while another shape is chosen for [land]: a
 * candidate's overlap or distance, or why it is not one. The API lists the
 * candidates; the causes follow its rule (glossary, "Match candidate"): an
 * area shares land with the shapes that can be a plot or an area, and a line
 * or a point lies within 10 m of a shape of its own kind.
 */
export type PickTag =
  | { cause: "overlap"; overlap: number; movesFrom?: string }
  | { cause: "distance"; distance: number; movesFrom?: string }
  | { cause: "kind"; kind: ShapeKind; wanted: "plot" | ShapeKind }
  | { cause: "joined" }
  | { cause: "no-overlap" }
  | { cause: "too-far" };

export function pickTagOf(
  shape: Pick<DraftShape, "kind" | "joinedFrom" | "match">,
  land: LandKind & { id?: string },
  candidate?: MatchCandidate,
): PickTag {
  // Choosing a shape matched to another plot or obstacle moves the match:
  // that one is then removed, unless another shape is chosen for it.
  const other = shape.match?.id;
  const moves =
    other !== undefined && other !== land.id ? { movesFrom: other } : {};
  if (candidate?.overlap !== undefined)
    return { cause: "overlap", overlap: candidate.overlap, ...moves };
  if (candidate?.distance !== undefined)
    return { cause: "distance", distance: candidate.distance.value, ...moves };
  if (land.use === "plot")
    return shape.kind === "point"
      ? { cause: "kind", kind: shape.kind, wanted: "plot" }
      : { cause: "no-overlap" };
  if (shape.kind !== land.kind)
    return { cause: "kind", kind: shape.kind, wanted: land.kind };
  if (shape.joinedFrom.length > 0) return { cause: "joined" };
  return land.kind === "area" ? { cause: "no-overlap" } : { cause: "too-far" };
}
