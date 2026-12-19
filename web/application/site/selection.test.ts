import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { describe, expect, it } from "vitest";
import { selectionOf } from "./selection";

const shape = (id: string, ...folder: string[]): SiteShape => ({
  id,
  name: id,
  folder,
  use: "unmarked",
  geometry: { type: "Point", coordinates: [0, 0] },
});
const SHAPES = [
  shape("1", "Village"),
  shape("2", "Village", "Fields"),
  shape("3", "Village", "Fields"),
  shape("4", "Roads"),
];
const area = { west: 1, south: 2, east: 3, north: 4 };
const swept = { area, ids: ["1", "4"], of: SHAPES.length };

describe("how the API is told which shapes a change is for", () => {
  it("names the map area that gave the selection, and not once it has changed", () => {
    expect(selectionOf(["1", "4"], SHAPES, swept)).toEqual({ mapArea: area });
    expect(selectionOf(["1", "2", "4"], SHAPES, swept)).toEqual({
      places: [1, 2, 4],
    });
    // A shape added since, such as a joined plot, may lie in the area unseen.
    expect(
      selectionOf(["1", "4"], [...SHAPES, shape("5", "Roads")], swept),
    ).toEqual({ places: [1, 4] });
  });

  it("names a folder when all of it is selected, and only then", () => {
    expect(selectionOf(["3", "2"], SHAPES)).toEqual({
      folder: ["Village", "Fields"],
    });
    expect(selectionOf(["1", "2", "3"], SHAPES)).toEqual({
      folder: ["Village"],
    });
    expect(selectionOf(["1", "2"], SHAPES)).toEqual({ places: [1, 2] });
    // All of the file is in no folder.
    expect(selectionOf(["1", "2", "3", "4"], SHAPES)).toEqual({
      places: [1, 2, 3, 4],
    });
  });
});
