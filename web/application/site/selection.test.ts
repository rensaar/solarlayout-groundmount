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
const area = { west: 1, south: 2, east: 3, north: 4, leftOut: false };
const swept = { area, ids: ["1", "4"], version: 3 };

describe("how the API is told which shapes a change is for", () => {
  it("names the map area that gave the selection, until the selection or the draft changes", () => {
    expect(selectionOf(["1", "4"], SHAPES, 3, swept)).toEqual({
      mapArea: area,
    });
    expect(selectionOf(["1", "2", "4"], SHAPES, 3, swept)).toEqual({
      places: [1, 2, 4],
    });
    // The area may take other shapes now: 1 added, or 1 left out and hidden.
    expect(selectionOf(["1", "4"], SHAPES, 4, swept)).toEqual({
      places: [1, 4],
    });
  });

  it("names a folder when all of it is selected, and only then", () => {
    expect(selectionOf(["3", "2"], SHAPES, 3)).toEqual({
      folder: ["Village", "Fields"],
    });
    expect(selectionOf(["1", "2", "3"], SHAPES, 3)).toEqual({
      folder: ["Village"],
    });
    expect(selectionOf(["1", "2"], SHAPES, 3)).toEqual({ places: [1, 2] });
    // All of the file is in no folder.
    expect(selectionOf(["1", "2", "3", "4"], SHAPES, 3)).toEqual({
      places: [1, 2, 3, 4],
    });
  });
});
