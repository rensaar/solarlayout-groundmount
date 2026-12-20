import { describe, expect, it } from "vitest";
import type { SiteShape } from "../site-map";
import { factsCleared } from "./obstacle-facts";

// The API's list, made up: no rule of the product is repeated here.
const shape: SiteShape = {
  id: "1",
  name: "1",
  use: "obstacle",
  obstacleType: "road",
  height: 4,
  width: 6,
  geometry: { type: "Point", coordinates: [77.6, 15.2] },
  factsTaken: [
    { type: "road", facts: ["height", "width"] },
    { type: "tree", facts: ["height", "width", "line-current"] },
    { type: "canal", facts: ["line-voltage"] },
  ],
};

describe("the facts that a new type clears", () => {
  it("are those the API lists for the old type and not for the new one", () => {
    expect(factsCleared(shape, "building")).toEqual({
      height: 4,
      width: 6,
    });
    expect(factsCleared(shape, "tree")).toBeUndefined();
  });

  it("leave out one that was never given, such as a height of 0, except a voltage, which was not known", () => {
    expect(
      factsCleared({ ...shape, height: 0, width: undefined }, "building"),
    ).toBeUndefined();
    expect(
      factsCleared({ ...shape, obstacleType: "canal" }, "building"),
    ).toEqual({ voltage: undefined });
  });
});
