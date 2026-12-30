import type { DraftShape, Overlap, SiteImport } from "@/domain/site";

// Where the user is with the plots that overlap. The backend finds each
// overlap, says what happened to it and puts them in order; this only counts
// and picks them.

/** The overlaps that wait for the user, the largest first. 2 plots have at most 1 of them. */
export const toSolveOf = (overlaps: readonly Overlap[]) =>
  overlaps.filter((it) => it.state === "to-solve");

/** The overlaps that the import or the user solved. */
export const solvedOf = (overlaps: readonly Overlap[]) =>
  overlaps.filter((it) => it.state !== "to-solve");

/** Names 2 plots, the same for each overlap that they have. */
export const pairOf = ({ places }: Pick<Overlap, "places">) => places.join("-");

/** The other one of 2 plots. */
export const otherOf = (
  { places: [one, other] }: Pick<Overlap, "places">,
  place: number,
) => (place === one ? other : one);

/** The plots that keep land which the plot at this [place] is drawn with, each once. */
export const keepersOf = (overlaps: readonly Overlap[], place: number) => [
  ...new Set(
    overlaps.flatMap(({ places, keptBy }) =>
      places.includes(place) && keptBy !== undefined && keptBy !== place
        ? [keptBy]
        : [],
    ),
  ),
];

/**
 * Which overlap is asked, of how many: those that the user answered count too.
 * A joined plot stands for 1 answer less than the plots it was joined from.
 */
export function questionAt({
  overlaps,
  joinedPlots,
}: Pick<SiteImport, "overlaps" | "joinedPlots">) {
  const open = new Set(toSolveOf(overlaps).map(pairOf));
  const answered = new Set(
    overlaps
      .filter((it) => it.state === "answered")
      .map(pairOf)
      .filter((pair) => !open.has(pair)),
  );
  const joins = joinedPlots.reduce((sum, it) => sum + it.from.length - 1, 0);
  const before = answered.size + joins;
  return { number: before + 1, count: before + open.size };
}

/**
 * The places of the plots that are part of a joined plot now, with the joined
 * ones between. They were not left out, so no map and no list shows them.
 */
export function joinedParts(
  joinedPlots: SiteImport["joinedPlots"],
  shapes: readonly Pick<DraftShape, "place" | "joinedFrom">[],
): ReadonlySet<number> {
  const madeFrom = new Map(shapes.map((it) => [it.place, it.joinedFrom]));
  const parts = new Set<number>();
  for (const { place, from } of joinedPlots) {
    // A plot joined from the file's points is a part too, and its points are not.
    const first = new Set(from);
    const add = (of: number) => {
      for (const part of madeFrom.get(of) ?? []) {
        parts.add(part);
        if (!first.has(part)) add(part);
      }
    };
    add(place);
  }
  return parts;
}

/** The overlap that the page asks: the first to solve, or 1 pair, whose land to solve comes before what was solved. */
export const askedOf = (
  overlaps: readonly Overlap[],
  asking: { pair: string } | "first" | undefined,
) =>
  asking === "first"
    ? toSolveOf(overlaps)[0]
    : asking && overlaps.find((it) => pairOf(it) === asking.pair);
