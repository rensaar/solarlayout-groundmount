import { expect, test } from "vitest";
import type { DraftFacts, DraftShape, SiteImport } from "@/domain/site";
import { factsAfter } from "./changed-facts";

const shape = (place: number, name: string) => ({ place, name }) as DraftShape;
const drawn = (place: number) => ({
  place,
  drawn: { type: "Point" as const, coordinates: [75, 25] as [number, number] },
});
const before: DraftFacts = {
  version: 4,
  shapes: [shape(1, "Plot"), shape(2, "Tree"), shape(3, "Pond")],
  madeGeometry: [drawn(2), drawn(3)],
};
const answer = (changed?: Partial<SiteImport["changed"]>) =>
  ({
    version: 5,
    changed: changed && {
      fromVersion: 4,
      shapes: [],
      madeGeometry: [],
      takenAway: [],
      ...changed,
    },
  }) as SiteImport;

test("a change's answer replaces, adds and takes away shapes with their geometry", () => {
  const now = factsAfter(
    before,
    // The tree's redrawing is undone, so it has no geometry of its own left.
    answer({
      shapes: [shape(2, "Oak"), shape(4, "Road")],
      madeGeometry: [drawn(4)],
      takenAway: [3],
    }),
  );
  expect(now).toEqual({
    version: 5,
    shapes: [shape(1, "Plot"), shape(2, "Oak"), shape(4, "Road")],
    madeGeometry: [drawn(4)],
  });
});

test("facts of another version, or an answer without what changed, are read again", () => {
  expect(factsAfter(before, answer({ fromVersion: 3 }))).toBeUndefined();
  expect(factsAfter(before, answer())).toBeUndefined();
});
