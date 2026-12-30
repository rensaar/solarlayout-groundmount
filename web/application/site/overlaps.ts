import type { Overlap } from "@/domain/site";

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

/** Which overlap is asked, of how many: those that the user answered count too. */
export function questionAt(overlaps: readonly Overlap[]) {
  const open = new Set(toSolveOf(overlaps).map(pairOf));
  const answered = new Set(
    overlaps
      .filter((it) => it.state === "answered")
      .map(pairOf)
      .filter((pair) => !open.has(pair)),
  );
  return { number: answered.size + 1, count: answered.size + open.size };
}

/** The overlap that the page asks: the first to solve, or 1 pair, whose land to solve comes before what was solved. */
export const askedOf = (
  overlaps: readonly Overlap[],
  asking: { pair: string } | "first" | undefined,
) =>
  asking === "first"
    ? toSolveOf(overlaps)[0]
    : asking && overlaps.find((it) => pairOf(it) === asking.pair);
