import type {
  DraftShape,
  ImportProgress,
  MatchCandidate,
  SiteChange,
} from "@/domain/site";

// What an import does to the site, in the groups that its screen shows.
// The backend decides each change; this only puts them in order.

export interface ChangeGroups {
  /** The places of the shapes whose boundary only the user can put right. */
  fix: number[];
  corrected: SiteChange[];
  added: SiteChange[];
  removed: SiteChange[];
  /** Added by hand, and not on the new land. */
  dropped: SiteChange[];
  unchanged: SiteChange[];
}

/**
 * A first import has no site to compare with, so the API lists no changes:
 * what is marked is what the site gets.
 */
export const firstChanges = (
  shapes: Readonly<Record<string, DraftShape>>,
): SiteChange[] =>
  Object.values(shapes).flatMap(({ place, mark, name }) =>
    mark === "plot" || mark === "obstacle"
      ? [{ kind: "added", mark, place, name, corrected: [] }]
      : [],
  );

/** The API's [changes] in groups, each with its plots first. */
export function changeGroups(
  changes: readonly SiteChange[],
  {
    areasToFix,
    plotsToFix,
    questionsOpen,
  }: Pick<ImportProgress, "areasToFix" | "plotsToFix" | "questionsOpen">,
): ChangeGroups {
  const of = (kind: SiteChange["kind"], dropped = false) => {
    const mine = changes.filter(
      (it) => it.kind === kind && (it.dropped === true) === dropped,
    );
    return [
      ...mine.filter((it) => it.mark === "plot"),
      ...mine.filter((it) => it.mark !== "plot"),
    ];
  };
  return {
    fix: [
      ...[...areasToFix, ...plotsToFix].map((it) => it.place),
      ...questionsOpen,
    ],
    corrected: of("corrected"),
    added: of("added"),
    removed: of("removed"),
    dropped: of("removed", true),
    unchanged: of("unchanged"),
  };
}

/**
 * The places of the first [most] candidates for a plot or obstacle, which the
 * API gives the likeliest first. The one that it has now, [current], is always
 * among them. A plot shares land with every parcel in it, which can be
 * thousands.
 */
export function closestShapes(
  candidates: readonly MatchCandidate[],
  current: number | undefined,
  most: number,
): number[] {
  const places = candidates.map((it) => it.place);
  return current === undefined
    ? places.slice(0, most)
    : [current, ...places.filter((it) => it !== current).slice(0, most - 1)];
}
