import type { SuggestedOutline, TickedPlots } from "@/domain/site";

// The land that the user ticks before it is accepted. A tick is on a shape of
// the file, or on an outline that is joined from several and is no shape yet.

/** What the map and the lists call an outline: its shape's id, or its own while it is joined from several. */
export const outlineId = ({
  place,
  number,
}: Pick<SuggestedOutline, "place" | "number">) =>
  place === undefined ? `outline-${number}` : String(place);

type Outline = Pick<SuggestedOutline, "place" | "number" | "inside">;

/**
 * The [ticked] ids without those that cannot be plots together. The API says
 * which shapes are inside an outline. The last tick wins (A162): [before] has
 * the ids that were ticked already, and a box on the map ticks all of its
 * [boxed] ids now, also those. The answer names what lost its tick.
 */
export function lastTickWins(
  ticked: readonly string[],
  before: readonly string[],
  outlines: readonly Outline[],
  boxed: readonly string[] = [],
) {
  const old = new Set(before);
  const again = new Set(boxed);
  /** Whether it had its tick, and this action did not tick it again. */
  const had = { has: (id: string) => old.has(id) && !again.has(id) };
  const ids = new Set(ticked);
  /** Outlines that hold a shape that was ticked now. */
  const outer: string[] = [];
  /** Shapes inside an outline that was ticked now, with that outline. */
  const inner: { id: string; outline: string }[] = [];
  for (const outline of outlines) {
    const id = outlineId(outline);
    if (!ids.has(id)) continue;
    const held = (outline.inside ?? []).map(String).filter((it) => ids.has(it));
    if (had.has(id) && held.some((it) => !had.has(it))) {
      ids.delete(id);
      outer.push(id);
    } else
      for (const it of held) {
        ids.delete(it);
        // What had no tick before has not lost one.
        if (old.has(it)) inner.push({ id: it, outline: id });
      }
  }
  return { ids: ticked.filter((it) => ids.has(it)), outer, inner };
}

/**
 * What a box on the map holds of the land, from the shapes of the file that
 * the API [found] in it. An outline joined from several is none of them. The
 * box holds it when it holds all of its parts, and then it stands for them.
 */
export function inBox(
  found: readonly string[],
  outlines: readonly Pick<
    SuggestedOutline,
    "place" | "number" | "joinedFrom"
  >[],
): string[] {
  const all = new Set(found);
  const held = outlines.filter(
    ({ place, joinedFrom }) =>
      place === undefined &&
      joinedFrom.length > 0 &&
      joinedFrom.every((part) => all.has(String(part))),
  );
  const parts = new Set(held.flatMap((it) => it.joinedFrom.map(String)));
  return [...found.filter((id) => !parts.has(id)), ...held.map(outlineId)];
}

/**
 * What is [ticked], as the API takes it. An outline goes by its number, and
 * each shape by its place, also one that is an outline: so the API knows that
 * a plot without a tick is not land.
 */
export function tickedPlots(
  ticked: readonly string[],
  outlines: readonly Outline[],
): TickedPlots {
  const ids = new Set(ticked);
  const mine = outlines.filter((it) => ids.has(outlineId(it)));
  const joined = new Set(
    mine.filter((it) => it.place === undefined).map(outlineId),
  );
  const places = ticked.filter((id) => !joined.has(id)).map(Number);
  return {
    numbers: mine.map((it) => it.number),
    places,
  };
}
