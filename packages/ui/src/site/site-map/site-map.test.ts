import { describe, expect, it } from "vitest";
import type { MapPosition, MapTokens } from "../../map-base";
import { areaOf, contains } from "../../map-base/geometry";
import { formatArea, formatLength } from "../size";
import { describeShape } from "./describe";
import { extentOf, featuresOf, type SiteMapView, statusesOf } from "./map-data";
import { overlayOf } from "./map-overlay";
import { inOrder, selectionFit } from "./map-shapes";
import { marqueeBox } from "./marquee";
import { legendOf } from "./SiteMapChrome";
import type { ShapeGeometry, SiteShape } from "./types";
import type { SiteMapWords } from "./words";

// Made-up words, so that no test depends on the app's.
const say: SiteMapWords["map"]["say"] = {
  none: "",
  selected: "",
  use: { plot: "", obstacle: "", unmarked: "", "left-out": "" },
  obstacle: {
    tree: "",
    building: "a house",
    "water-body": "",
    stream: "",
    canal: "",
    road: "",
    "transmission-line": "",
    other: "",
  },
  status: { defect: "", "to-check": "look", repair: "mended" },
};
const legend: SiteMapWords["legend"] = {
  title: "",
  changes: "",
  unchanged: "",
  added: "",
  corrected: "",
  removed: "",
  use: { plot: "", obstacle: "", unmarked: "", "left-out": "" },
  status: { defect: "", "to-check": "", repair: "" },
  preview: { title: "", buildable: "", plots: "", obstacles: "" },
};
const change = {
  added: "{name} +",
  removed: "{name} -",
  corrected: "{name} ~",
};

const square = (x: number, y: number, side: number): MapPosition[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
  [x, y],
];
const polygon = (...coordinates: MapPosition[][]): ShapeGeometry => ({
  type: "Polygon",
  coordinates,
});
const shape = (rest: Partial<SiteShape> = {}): SiteShape => ({
  id: "a",
  name: "Plot 2",
  use: "plot",
  geometry: polygon(square(0, 0, 0.001)),
  ...rest,
});
const featureOf = (s: SiteShape, kind: string, view: SiteMapView = "use") =>
  featuresOf([s], view, change).find((f) => f.properties.kind === kind);

describe("sizes", () => {
  it.each([
    [0.64, "0.6 m²"],
    [0.96, "1 m²"],
    [300, "300 m²"],
    [999.6, "0.10 ha"],
    [4_500, "0.45 ha"],
    [9_960, "1.0 ha"],
    [186_000, "18.6 ha"],
  ])("writes %d m² as %s", (area, text) => {
    expect(formatArea(area)).toBe(text);
  });

  it.each([
    [0.4, "0.4 m"],
    [0.97, "1 m"],
    [140.2, "140 m"],
    [1_742, "1,742 m"],
    [9_999.4, "9,999 m"],
    [9_999.6, "10.00 km"],
    [12_400, "12.40 km"],
  ])("writes %d m as %s", (length, text) => {
    expect(formatLength(length)).toBe(text);
  });
});

describe("where things sit", () => {
  it("fits a view to the shape before too, where that is drawn", () => {
    const before = polygon(square(1, 1, 0.001));
    const moved = shape({ change: "corrected", previous: before });
    expect(extentOf(moved, "changes")).toEqual([moved.geometry, before]);
    expect(extentOf(moved, "use")).toEqual([moved.geometry]);
  });

  it("keeps a plot's label off a small area inside it", () => {
    const plot = shape({ id: "plot", geometry: polygon(square(0, 0, 0.004)) });
    // A pump house right where the plot's centre is.
    const house = shape({
      id: "house",
      use: "obstacle",
      geometry: polygon(square(0.0019, 0.0019, 0.0002)),
    });
    const label = featuresOf([plot, house], "use", change).find(
      (f) => f.properties.shape === "plot" && f.properties.kind === "label",
    );
    if (label?.geometry.type !== "Point") throw new Error("no label");
    expect(contains(plot.geometry, label.geometry.coordinates)).toBe(true);
    expect(contains(house.geometry, label.geometry.coordinates)).toBe(false);
  });

  it("gives a line in parts one label and one marker, on its longest part", () => {
    const line = shape({
      use: "obstacle",
      obstacleType: "transmission-line",
      statuses: ["to-check"],
      geometry: {
        type: "MultiLineString",
        coordinates: [
          [
            [0, 0],
            [0, 0.001],
          ],
          [
            [0.01, 0],
            [0.01, 0.004],
          ],
        ],
      },
    });
    const kinds = featuresOf([line], "use", change).map(
      (f) => f.properties.kind,
    );
    expect(kinds.filter((kind) => kind === "label")).toHaveLength(1);
    expect(kinds.filter((kind) => kind === "status")).toHaveLength(1);
    for (const kind of ["label", "status"]) {
      const at = featureOf(line, kind)?.geometry.coordinates;
      expect(at?.[0]).toBeCloseTo(0.01);
      expect(at?.[1]).toBeCloseTo(0.002);
    }
  });

  it("puts a defect's marker at the defect, and a joined plot's in the middle", () => {
    const gap: ShapeGeometry = {
      type: "LineString",
      coordinates: [
        [0, 0],
        [0, 2],
      ],
    };
    expect(
      featureOf(shape({ statuses: ["defect"], defect: gap }), "status")
        ?.geometry.coordinates,
    ).toEqual([0, 1]);
    const joined = shape({
      geometry: polygon(square(0, 0, 2)),
      statuses: ["to-check"],
      joinedFrom: ["1", "2", "3", "4"],
    });
    const at = featureOf(joined, "status")?.geometry.coordinates;
    expect(at?.[0]).toBeCloseTo(1);
    expect(at?.[1]).toBeCloseTo(1);
  });

  it("numbers the points a plot is joined from, and not lines", () => {
    const numbersOf = (geometry: ShapeGeometry) => {
      const source = shape({ id: "1", geometry });
      const joined = shape({
        id: "2",
        geometry: polygon(square(0, 0, 2)),
        joinedFrom: ["1"],
      });
      return overlayOf({
        shapes: new Map([source, joined].map((s) => [s.id, s])),
        selected: [],
      }).map((it) => it.properties.text);
    };
    expect(numbersOf({ type: "Point", coordinates: [0, 0] })).toEqual(["1"]);
    expect(
      numbersOf({
        type: "LineString",
        coordinates: [
          [0, 0],
          [0, 2],
        ],
      }),
    ).toEqual([]);
  });

  it("keeps a selection, its casing and half its marker clear of the controls", () => {
    const sizes: Partial<Record<string, number>> = {
      "space-6": 24,
      "map-casing-width": 4,
      "map-marker-size": 20,
    };
    const t: MapTokens = {
      color: () => "",
      number: (name) => sizes[name] ?? 0,
      dash: () => [],
    };
    const room = { top: 60, right: 8, bottom: 40, left: 8 };
    expect(selectionFit(room, t, false, 15.2).padding).toEqual({
      top: 86,
      right: 34,
      bottom: 66,
      left: 34,
    });
    expect(selectionFit(room, t, true, 15.2).padding.top).toBe(96);
  });
});

describe("what someone points at", () => {
  const at: MapPosition = [0.5, 0.5];
  const line = (id: string, y: number) =>
    shape({
      id,
      geometry: {
        type: "LineString",
        coordinates: [
          [0, y],
          [1, y],
        ],
      },
    });
  const dot = (id: string, x: number) =>
    shape({ id, geometry: { type: "Point", coordinates: [x, 0.5] } });
  const field = shape({ id: "field", geometry: polygon(square(0, 0, 1)) });
  const pond = shape({
    id: "pond",
    geometry: polygon(square(0.4, 0.4, 0.2)),
  });
  /** Close enough for a finger, and not under it. */
  const beside = shape({
    id: "beside",
    geometry: polygon(square(0.51, 0.51, 0.01)),
  });
  const ids = (...hits: SiteShape[]) => inOrder(hits, at).map((it) => it.id);

  it("is a point, then a line, then the smallest area that holds the place", () => {
    expect(
      ids(beside, field, pond, line("fence", 0.51), dot("stone", 0.52)),
    ).toEqual(["stone", "fence", "pond", "field", "beside"]);
  });

  it("is the nearest of several points or lines", () => {
    expect(
      ids(
        line("far", 0.53),
        dot("b", 0.47),
        line("near", 0.49),
        dot("a", 0.51),
      ),
    ).toEqual(["a", "b", "near", "far"]);
  });
});

describe("markers", () => {
  it("shows one status, the most urgent", () => {
    const s = shape({ statuses: ["repair", "to-check", "defect"] });
    expect(statusesOf(s)).toEqual(["defect", "to-check", "repair"]);
    expect(
      featuresOf([s], "use", change).filter(
        (f) => f.properties.kind === "status",
      ),
    ).toHaveLength(1);
    expect(featureOf(s, "status")?.properties.icon).toBe("marker-defect");
  });

  it("keeps an obstacle's type beside its status", () => {
    const s = shape({
      use: "obstacle",
      obstacleType: "tree",
      statuses: ["defect"],
    });
    expect(featureOf(s, "type")?.properties.icon).toBe("type-tree");
    expect(featureOf(s, "status")?.properties.icon).toBe("marker-defect");
  });

  it("shows the change in place of the status in Changes", () => {
    const s = shape({ statuses: ["defect"], change: "added" });
    expect(featureOf(s, "status", "changes")?.properties.icon).toBe(
      "marker-added",
    );
    expect(
      featureOf({ ...s, change: "unchanged" }, "status", "changes"),
    ).toBeUndefined();
  });

  it.each([
    ["added", "Plot 2 +"],
    ["removed", "Plot 2 -"],
    ["corrected", "Plot 2 ~"],
    ["unchanged", "Plot 2"],
  ] as const)("labels a shape that is %s with what happened", (kind, text) => {
    expect(
      featureOf(shape({ change: kind }), "label", "changes")?.properties.text,
    ).toBe(text);
  });
});

it("counts only marked shapes as unchanged in the Changes legend", () => {
  const shapes = [
    shape({ id: "plot", change: "unchanged" }),
    shape({ id: "obstacle", use: "obstacle", change: "unchanged" }),
    shape({ id: "unmarked", use: "unmarked" }),
    shape({ id: "left-out", use: "left-out" }),
    shape({ id: "added", change: "added" }),
  ];
  const { items } = legendOf({
    shapes,
    visible: new Set(shapes.map(({ id }) => id)),
    view: "changes",
    leftOut: true,
    words: legend,
  });
  expect(items.map(({ id, value }) => [id, value])).toEqual([
    ["unchanged", "2"],
    ["added", "1"],
  ]);
});

it("describes a shape with its kind, the size it is given and all that is open", () => {
  // The square itself covers 1.2 ha: only the size given is said.
  const house = shape({
    name: "Pump house",
    use: "obstacle",
    obstacleType: "building",
    area: 45_000,
    statuses: ["repair", "to-check"],
  });
  expect(describeShape(house, say)).toBe(
    "Pump house, a house, 4.5 ha, look, mended",
  );
  expect(describeShape({ ...house, area: undefined }, say)).toBe(
    "Pump house, a house, look, mended",
  );
});

describe("the canopy of a tree", () => {
  const tree = shape({
    use: "obstacle",
    obstacleType: "tree",
    geometry: { type: "Point", coordinates: [75.9, 17.7] },
    canopyWidth: 5,
  });

  it("is an area on the ground as wide as the canopy", () => {
    const canopy = featureOf(tree, "canopy")!;
    expect(Math.sqrt((4 * areaOf(canopy.geometry)) / Math.PI)).toBeCloseTo(
      5,
      1,
    );
  });

  it("shows closer in when it is narrow, as the marker covers it until then", () => {
    const from = (canopyWidth: number) =>
      featureOf({ ...tree, canopyWidth }, "canopy")!.properties.from!;
    expect(from(5) - from(20)).toBe(2);
  });

  it("is gone with a tree that was removed", () => {
    expect(
      featureOf({ ...tree, change: "removed" }, "canopy", "changes"),
    ).toBeUndefined();
  });
});

it("turns a drawn area with the map, from corner to corner of the drag", () => {
  const drag = { from: { x: 10, y: 20 }, to: { x: 110, y: 60 } };
  expect(marqueeBox(drag, 0)).toMatchObject({
    left: 10,
    top: 20,
    width: 100,
    height: 40,
  });
  // A quarter turn: its width is what was its height, about the same middle.
  const turned = marqueeBox(drag, 90);
  expect(turned.width).toBeCloseTo(40);
  expect(turned.height).toBeCloseTo(100);
  expect(turned.left + turned.width / 2).toBeCloseTo(60);
  expect(turned.top + turned.height / 2).toBeCloseTo(40);
  // Along its own side it is a line.
  const along = { from: { x: 0, y: 0 }, to: { x: 50, y: 50 } };
  expect(marqueeBox(along, 45).width).toBeCloseTo(0);
  expect(marqueeBox(along, -45).height).toBeCloseTo(0);
});
