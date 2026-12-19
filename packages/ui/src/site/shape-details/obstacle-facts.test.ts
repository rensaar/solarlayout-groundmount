import { describe, expect, it } from "vitest";
import type { SiteShape } from "../site-map";
import { factsCleared } from "./obstacle-facts";

// The API's list, made up: no rule of the product is repeated here.
const shape: SiteShape = {
  id: "1",
  name: "1",
  use: "obstacle",
  obstacleType: "road",
  width: 6,
  geometry: { type: "Point", coordinates: [77.6, 15.2] },
  factsTaken: [
    { type: "road", facts: ["width"] },
    { type: "tree", facts: ["width", "line-current"] },
    { type: "canal", facts: ["line-voltage"] },
  ],
};

describe("the facts that a new type clears", () => {
  it("are those the API lists for the old type and not for the new one", () => {
    expect(factsCleared(shape, "building")).toEqual({ width: 6 });
    expect(factsCleared(shape, "tree")).toBeUndefined();
  });

  it("leave out one that was never given, except a voltage, which was not known", () => {
    expect(
      factsCleared({ ...shape, width: undefined }, "building"),
    ).toBeUndefined();
    expect(
      factsCleared({ ...shape, obstacleType: "canal" }, "building"),
    ).toEqual({ voltage: undefined });
  });
});
