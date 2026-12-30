import { describe, expect, it } from "vitest";
import type { ObstacleType, SiteShape } from "../site-map";
import { factsCleared, sidesOf, typesOf, typesOfAny } from "./obstacle-facts";

// The API's list, made up: no rule of the product is repeated here.
const shape: SiteShape = {
  id: "1",
  name: "1",
  use: "obstacle",
  obstacleType: "road",
  height: 4,
  heightGiven: true,
  width: 6,
  geometry: { type: "Point", coordinates: [77.6, 15.2] },
  factsTaken: [
    { type: "road", facts: ["height", "width"] },
    { type: "tree", facts: ["height", "width", "line-current"] },
    { type: "canal", facts: ["line-voltage"] },
  ],
};

describe("the facts that go with the type", () => {
  it("are those the API lists for it, also when the new type takes them too", () => {
    expect(factsCleared(shape)).toEqual({ height: 4, width: 6 });
  });

  it("include a setback only when it is the obstacle's own", () => {
    const cleared = (from: "own" | "default") =>
      factsCleared({
        ...shape,
        setback: { distance: 9, from, withoutOwn: 5 },
      });

    expect(cleared("own")).toHaveProperty("setback", 9);
    expect(cleared("default")).not.toHaveProperty("setback");
  });

  it("leave out one that was never given, such as a height that the API says is not, except a voltage, which was not known", () => {
    expect(
      factsCleared({ ...shape, heightGiven: false, width: undefined }),
    ).toBeUndefined();
    expect(factsCleared({ ...shape, obstacleType: "canal" })).toEqual({
      voltage: undefined,
    });
  });
});

describe("the sides that a setback is on", () => {
  it("are those of an obstacle drawn as a line, from its width when it has one", () => {
    const line: SiteShape = { ...shape, length: 90, width: undefined };

    expect(sidesOf(line)).toBe("line");
    expect(sidesOf({ ...line, width: 6 })).toBe("width");
    expect(sidesOf({ ...line, length: undefined })).toBeUndefined();
  });
});

describe("the types to choose from", () => {
  it("are those that every selected shape can be", () => {
    const other: SiteShape = {
      ...shape,
      factsTaken: [
        { type: "canal", facts: [] },
        { type: "other", facts: [] },
        { type: "road", facts: [] },
      ],
    };

    expect(typesOf([shape, other])).toEqual(["road", "canal"]);
  });

  it("are those that at least 1 can be, when marking passes over the rest", () => {
    const canBe = (...types: ObstacleType[]): SiteShape => ({
      ...shape,
      factsTaken: types.map((type) => ({ type, facts: [] })),
    });

    expect(typesOfAny([canBe("tree"), canBe("road", "canal")])).toEqual(
      new Set(["tree", "road", "canal"]),
    );
  });
});
