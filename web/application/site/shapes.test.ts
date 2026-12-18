import { describe, expect, it } from "vitest";
import type { DraftFeature, DraftShape } from "@/domain/site";
import { draftShapes } from "./shapes";

const square = {
  type: "Polygon" as const,
  coordinates: [
    [
      [75, 25],
      [75.01, 25],
      [75.01, 25.01],
      [75, 25],
    ] as [number, number][],
  ],
};
const closed = {
  type: "Polygon" as const,
  coordinates: [
    [
      [75, 25],
      [75.01, 25],
      [75, 25.01],
      [75, 25],
    ] as [number, number][],
  ],
};
const line = {
  type: "LineString" as const,
  coordinates: [
    [75, 25],
    [75.02, 25.02],
  ] as [number, number][],
};

const feature = (
  place: number,
  properties: Partial<DraftFeature["properties"]> = {},
  geometry: DraftFeature["geometry"] = square,
): DraftFeature => ({
  id: place,
  geometry,
  properties: {
    place,
    folder: [],
    kind: "area",
    defects: [],
    ...properties,
  },
});

const fact = (place: number, facts: Partial<DraftShape> = {}): DraftShape => ({
  place,
  folder: [],
  kind: "area",
  joinedFrom: [],
  voltageToCheck: false,
  defects: [],
  ...facts,
});

describe("a draft's shapes on the map", () => {
  it("are what each shape is marked as, and unmarked until someone marks it", () => {
    const shapes = draftShapes(
      [
        feature(1, { mark: "plot" }),
        feature(2),
        feature(3, { mark: "left-out" }),
      ],
      [],
      [],
    );

    expect(shapes.map((it) => [it.id, it.use])).toEqual([
      ["1", "plot"],
      ["2", "unmarked"],
      ["3", "left-out"],
    ]);
  });

  it("draw a repaired shape as repaired, and say what the person should look at", () => {
    const [repaired, open] = draftShapes(
      [
        feature(1, {
          repaired: closed,
          defects: [{ kind: "gap", state: "repaired" }],
        }),
        feature(2, {
          defects: [
            { kind: "self-crossing", state: "repaired" },
            { kind: "other", state: "open", reason: "hole-cannot-be-cut" },
          ],
        }),
      ],
      [],
      [],
    );

    expect(repaired?.geometry).toEqual(closed);
    expect(repaired?.statuses).toEqual(["repair"]);
    expect(open?.geometry).toEqual(square);
    expect(open?.statuses).toEqual(["defect", "repair"]);
  });

  it("carry an obstacle's facts from the list, in the units the map shows", () => {
    const [tl] = draftShapes(
      [
        feature(
          1,
          { mark: "obstacle", obstacleType: "transmission-line", kind: "line" },
          line,
        ),
      ],
      [
        fact(1, {
          kind: "line",
          obstacle: {
            type: "transmission-line",
            height: { value: 25, unit: "m" },
            lineVoltage: { value: 132_000, unit: "V" },
            lineCurrent: "dc",
          },
        }),
      ],
      [],
    );

    expect(tl).toMatchObject({
      obstacleType: "transmission-line",
      height: 25,
      voltage: 132,
      current: "DC",
    });
  });

  it("leave a fact out when the file and the person have given none, so the map asks for it", () => {
    const [tl] = draftShapes(
      [
        feature(
          1,
          { mark: "obstacle", obstacleType: "transmission-line", kind: "line" },
          line,
        ),
      ],
      [
        fact(1, {
          kind: "line",
          voltageToCheck: true,
          obstacle: { type: "transmission-line" },
        }),
      ],
      [],
    );

    expect(tl?.height).toBeUndefined();
    expect(tl?.voltage).toBeUndefined();
  });

  it("name the plots a plot overlaps, with the land they share", () => {
    const [a, b] = draftShapes(
      [
        feature(1, { name: "A", mark: "plot" }),
        feature(2, { name: "B", mark: "plot" }),
      ],
      [],
      [{ places: [1, 2], area: { value: 40, unit: "m2" } }],
    );

    expect(a?.overlaps).toEqual([{ id: "2", name: "B", area: 40 }]);
    expect(b?.overlaps).toEqual([{ id: "1", name: "A", area: 40 }]);
  });

  it("show a proposed match as one to answer, and the points a plot was joined from", () => {
    const [joined] = draftShapes(
      [feature(4, { match: { id: "plt_01", state: "proposed" } })],
      [fact(4, { joinedFrom: [2, 3] })],
      [],
    );

    expect(joined?.change).toBe("match");
    expect(joined?.joinedFrom).toEqual(["2", "3"]);
  });
});
