import { describe, expect, it } from "vitest";
import type { ShapeGeometry } from "../site-map";
import { takesWidth } from "./obstacle-facts";

const LINE: ShapeGeometry = {
  type: "LineString",
  coordinates: [
    [77.6, 15.2],
    [77.61, 15.2],
  ],
};
const AREA: ShapeGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [77.6, 15.2],
      [77.61, 15.2],
      [77.61, 15.21],
      [77.6, 15.2],
    ],
  ],
};

describe("takesWidth", () => {
  it.each([
    ["road", LINE, true],
    ["building", LINE, false],
    ["road", AREA, false],
  ] as const)("a %s: %o", (obstacleType, geometry, has) => {
    expect(
      takesWidth({
        id: "1",
        name: "1",
        use: "obstacle",
        obstacleType,
        geometry,
      }),
    ).toBe(has);
  });
});
