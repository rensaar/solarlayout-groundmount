import { describe, expect, it } from "vitest";
import type {
  DraftShape,
  Geometry,
  MadeGeometry,
  Overlap,
  ShapeGeometry,
} from "@/domain/site";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { byOrigin, draftShapes as draw, withChanges } from "./shapes";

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

/** 1 shape as the API gives it: what was uploaded, its facts, and what the draft made of it. */
interface Given {
  uploaded?: ShapeGeometry;
  facts: DraftShape;
  made?: MadeGeometry;
}

const feature = (
  place: number,
  facts: Partial<DraftShape> = {},
  geometry: Geometry | undefined = square,
  made?: Omit<MadeGeometry, "place">,
): Given => ({
  uploaded: { place, geometry },
  facts: {
    place,
    folder: [],
    kind: "area",
    joinedFrom: [],
    defects: [],
    marks: ["plot", "obstacle", "left-out"],
    joinable: false,
    factsTaken: [],
    blockers: [],
    notices: [],
    ...facts,
  },
  made: made && { place, ...made },
});

const draftShapes = (
  given: readonly Given[],
  overlaps: Parameters<typeof draw>[2],
) =>
  draw(
    given.flatMap((it) => it.uploaded ?? []),
    {
      version: 1,
      shapes: given.map((it) => it.facts),
      madeGeometry: given.flatMap((it) => it.made ?? []),
    },
    overlaps,
  );

const overlap: Overlap = {
  places: [1, 2],
  state: "to-solve",
  area: { value: 40, unit: "m2" },
  land: [closed],
  canKeep: [1, 2],
};

const crossing: Geometry = { type: "Point", coordinates: [75.91, 17.71] };
const gap: Geometry = { type: "Point", coordinates: [75.92, 17.72] };

describe("a draft's shapes on the map", () => {
  it("draw a repaired shape as repaired, and say what the person should look at", () => {
    const [repaired, open, undone] = draftShapes(
      [
        feature(1, { defects: [{ kind: "gap", state: "repaired" }] }, square, {
          repaired: closed,
        }),
        feature(2, {
          defects: [
            { kind: "self-crossing", state: "repaired", location: crossing },
            { kind: "gap", state: "open", location: gap },
          ],
        }),
        feature(3, { defects: [{ kind: "gap", state: "undone" }] }),
      ],
      [],
    );

    expect(repaired?.geometry).toEqual(closed);
    expect(repaired?.statuses).toEqual(["repair"]);
    expect(open?.geometry).toEqual(square);
    expect(open?.statuses).toEqual(["defect", "repair"]);
    expect(open?.defect).toEqual(gap);
    expect(undone?.statuses).toEqual(["defect"]);
  });

  it("draw a joined plot, which was not in the file, from what the draft made", () => {
    const joined = {
      ...feature(2, { joinedFrom: [1] }, square, { joined: closed }),
      uploaded: undefined,
    };
    const [, plot] = draftShapes([feature(1, {}, line), joined], []);

    expect(plot).toMatchObject({ id: "2", geometry: closed });
  });

  it("draw an obstacle added by hand, which no file has, as it was drawn last", () => {
    const drawn = {
      ...feature(3, { mark: "obstacle", origin: "by-hand" }, square, {
        drawn: closed,
      }),
      uploaded: undefined,
    };
    const [obstacle] = draftShapes([drawn], []);

    expect(obstacle).toMatchObject({ id: "3", geometry: closed });
  });

  it("say which obstacle added by hand is not on the current site yet", () => {
    const byHand = { mark: "obstacle", origin: "by-hand" } as const;
    const [added, before] = draftShapes(
      [feature(1, byHand), feature(2, { ...byHand, match: { id: "obs_1" } })],
      [],
    );
    expect([added?.change, before?.change]).toEqual(["added", undefined]);
  });

  it("ask to check what the API says is missing, and nothing else", () => {
    const shapes = draftShapes(
      [
        feature(1, { blockers: ["no-type", "open-defect"] }),
        feature(2, { voltageToCheck: "not-known" }),
        // It has no type either, and the API does not ask for one.
        feature(3, { mark: "obstacle" }),
      ],
      [],
    );

    expect(shapes.map((it) => it.statuses)).toEqual([
      ["to-check"],
      ["to-check"],
      undefined,
    ]);
  });

  it("carry an obstacle's facts in the units the map shows", () => {
    const [tl] = draftShapes(
      [
        feature(
          1,
          {
            mark: "obstacle",
            kind: "line",
            obstacle: {
              type: "transmission-line",
              lineVoltage: { value: 132_000, unit: "V" },
              lineCurrent: "dc",
            },
          },
          line,
        ),
      ],
      [],
    );

    expect(tl).toMatchObject({
      obstacleType: "transmission-line",
      voltage: 132,
      current: "DC",
    });
  });

  it("name the plots a plot overlaps, with the land they share", () => {
    const [a, b] = draftShapes(
      [
        feature(1, { name: "A", mark: "plot" }),
        feature(2, { name: "B", mark: "plot" }),
      ],
      [overlap],
    );

    expect(a?.overlaps).toEqual([{ id: "2", name: "B", area: 40 }]);
    expect(b?.overlaps).toEqual([{ id: "1", name: "A", area: 40 }]);
    // 1 overlap has 1 mark, not 1 for each of the 2.
    expect([a?.statuses, b?.statuses]).toEqual([["defect"], undefined]);
    expect(a?.defect).toEqual({
      type: "MultiLineString",
      coordinates: closed.coordinates,
    });
    expect(b?.defect).toBeUndefined();
  });

  it("draw a plot without the land that another one keeps, and nothing left to solve", () => {
    const [a, b] = draftShapes(
      [
        feature(1, { name: "A", mark: "plot" }),
        feature(2, { name: "B", mark: "plot" }, square, { keptLand: closed }),
      ],
      [{ ...overlap, state: "answered", keptBy: 1 }],
    );

    expect(b?.geometry).toEqual(closed);
    expect(a?.overlaps).toBeUndefined();
    expect(a?.statuses).toBeUndefined();
  });
});

describe("the shapes the Changes view draws", () => {
  const shapes = draftShapes(
    [
      feature(1),
      feature(2, { match: { id: "plot_2", overlap: 0.9 } }),
      feature(3),
    ],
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

  it("marks each shape with its change, and a corrected one with the shape it had", () => {
    expect(changed.map((it) => [it.id, it.change])).toEqual([
      ["1", "unchanged"],
      ["2", "corrected"],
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

describe("the shapes of an import by where they come from", () => {
  it("has a kept obstacle apart from what can be marked, and a removed one nowhere", () => {
    const shape = (id: string, use: SiteShape["use"]): SiteShape => ({
      id,
      name: id,
      use,
      geometry: { type: "Point", coordinates: [75, 25] },
    });
    const { inFile, byHand } = byOrigin(
      [
        shape("1", "obstacle"),
        shape("2", "left-out"),
        shape("3", "obstacle"),
        shape("4", "left-out"),
      ],
      {
        "1": { origin: "file" },
        "2": {},
        "3": { origin: "by-hand" },
        "4": { origin: "by-hand" },
      },
    );

    expect(inFile.map((it) => it.id)).toEqual(["1", "2"]);
    expect(byHand.map((it) => it.id)).toEqual(["3"]);
  });
});
