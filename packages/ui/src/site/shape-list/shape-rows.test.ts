import { describe, expect, it } from "vitest";
import type { SiteShape } from "../site-map";
import { rowsOf, treeOf } from "./shape-rows";

const shape = (
  name: string,
  folder: string[],
  more: Partial<SiteShape> = {},
): SiteShape => ({
  id: name,
  name,
  folder,
  use: "plot",
  geometry: { type: "Point", coordinates: [77, 14] },
  ...more,
});

const SHAPES = [
  shape("A", ["Land"]),
  shape("B", ["Land"], { statuses: ["repair"] }),
  shape("C", ["Land"], { statuses: ["defect"] }),
  shape("D", ["Land"]),
  shape("E", ["Land", "Old"]),
  shape("F", []),
];
const names = (isOpen: () => boolean) =>
  rowsOf(treeOf(SHAPES), isOpen).map((row) =>
    row.kind === "folder" ? `${row.name}/` : row.shape.name,
  );

describe("rowsOf", () => {
  it("puts what needs an answer first in its folder, and keeps the file's order", () => {
    expect(names(() => true)).toEqual([
      "Land/",
      "Old/",
      "E",
      "C",
      "A",
      "B",
      "D",
      "F",
    ]);
  });

  it("keeps a closed folder's shapes, at any depth, for its checkbox", () => {
    const rows = rowsOf(treeOf(SHAPES), () => false);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ kind: "folder", of: 2, position: 1 });
    expect(rows[0]?.kind === "folder" && [...rows[0].ids].sort()).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
    ]);
  });

  it("puts what is made of the shapes in the file before every folder", () => {
    const rows = rowsOf(treeOf(SHAPES, [shape("Outline 3", [])]), () => false);
    expect(rows.map((row) => row.key)[0]).toBe("Outline 3");
    expect(rows.map(({ position, of }) => [position, of])).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });
});
