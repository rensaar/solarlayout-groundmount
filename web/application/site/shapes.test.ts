import { describe, expect, it } from "vitest";
import type { DraftFeature, DraftShape } from "@/domain/site";
import { draftShapes, withChanges } from "./shapes";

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
  marks: ["plot", "obstacle", "left-out"],
  notices: [],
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

describe("the shapes the Changes view draws", () => {
  const shapes = draftShapes(
    [
      feature(1),
      feature(2, { match: { id: "plot_2", state: "proposed", overlap: 0.9 } }),
      feature(3),
    ],
    [],
    [],
  );
  const land = {
    plot_1: { name: "Plot 1", geometry: closed, use: "plot", kind: "area" },
    plot_2: { name: "Plot 2", geometry: closed, use: "plot", kind: "area" },
    obs_1: { name: "TL", geometry: line, use: "obstacle", kind: "line" },
  } as const;
  const changed = withChanges(
    shapes,
    [
      {
        kind: "unchanged",
        mark: "plot",
        id: "plot_1",
        place: 1,
        corrected: [],
      },
      {
        kind: "corrected",
        mark: "plot",
        id: "plot_2",
        place: 2,
        corrected: ["shape"],
      },
      {
        kind: "removed",
        mark: "obstacle",
        id: "obs_1",
        name: "TL",
        corrected: [],
      },
      { kind: "added", mark: "plot", place: 3, corrected: [] },
    ],
    land,
  );

  it("marks each shape with its change, and keeps a proposed match as a match", () => {
    expect(changed.map((it) => [it.id, it.change])).toEqual([
      ["1", "unchanged"],
      ["2", "match"],
      ["3", "added"],
      ["removed-obs_1", "removed"],
    ]);
    expect(changed[1]?.previous).toEqual(closed);
  });

  it("draws a removed plot or obstacle where the current site has it", () => {
    expect(changed[3]).toMatchObject({
      name: "TL",
      use: "obstacle",
      geometry: line,
    });
  });
});
