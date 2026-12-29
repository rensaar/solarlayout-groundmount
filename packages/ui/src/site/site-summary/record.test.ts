import { describe, expect, it } from "vitest";
import type { SiteShape } from "../site-map";
import { recordOf } from "./record";
import type { SiteRecordWords } from "./words";

// Made-up words, so that no test depends on the app's.
const record: SiteRecordWords["site"]["record"] = {
  area: "area",
  perimeter: "perimeter",
  holes: "holes",
  none: "none",
  overlaps: "overlaps",
  type: "type",
  length: "length",
  height: "height",
  heightNotGiven: "nobody said",
  canopyWidth: "canopy width",
  width: "width",
  voltage: "voltage",
  notKnown: "who knows",
  assumed: "taken as {value}",
  setback: "setback",
  setbackOfSite: "elsewhere {value}",
  eachSide: { line: "both sides", width: "both edges" },
  current: "current",
};
const words: SiteRecordWords = {
  site: { record },
  shape: {
    type: {
      tree: "",
      building: "",
      "water-body": "",
      stream: "",
      canal: "a canal",
      road: "a road",
      "transmission-line": "a line",
      other: "",
    },
  },
  details: { head: { separator: ", " }, currents: { AC: "ac", DC: "dc" } },
};

const along: SiteShape["geometry"] = {
  type: "LineString",
  coordinates: [
    [77, 14],
    [77.01, 14],
  ],
};
const obstacle = (more: Partial<SiteShape>): SiteShape => ({
  id: "obstacle",
  name: "Obstacle",
  use: "obstacle",
  geometry: along,
  ...more,
});
const facts = (shape: SiteShape) =>
  Object.fromEntries(
    recordOf(shape, words).map(({ term, values, note }) => [
      term,
      note === undefined ? values : [...values, note],
    ]),
  );

describe("the record of an obstacle", () => {
  it("says a voltage is not known only when the API says so", () => {
    const line = obstacle({
      obstacleType: "transmission-line",
      current: "DC",
      voltageToCheck: "not-known",
    });

    expect(facts(line)).toMatchObject({
      [record.voltage]: [record.notKnown],
      [record.current]: [words.details.currents.DC],
    });
    expect(
      facts({ ...line, voltage: 1_500, voltageToCheck: "above-table" }),
    ).toMatchObject({ [record.voltage]: ["1500 kV"] });
  });

  it("names the voltage that the API assumes", () => {
    const line = obstacle({ voltageToCheck: "not-known", assumedVoltage: 132 });

    expect(facts(line)).toMatchObject({
      [record.voltage]: ["taken as 132 kV"],
    });
  });

  it("says that a height was not given only when the API says so", () => {
    const building = (heightGiven: boolean) =>
      facts(obstacle({ height: 0, heightGiven }))[record.height];

    expect(building(false)).toEqual(["0 m", record.heightNotGiven]);
    expect(building(true)).toEqual(["0 m"]);
  });

  it("says that the setback of a line is on both sides", () => {
    const setback = { distance: 5, from: "default", withoutOwn: 5 } as const;

    expect(facts(obstacle({ setback, length: 90 }))[record.setback]).toEqual([
      "5 m",
      record.eachSide.line,
    ]);
    expect(facts(obstacle({ setback }))[record.setback]).toEqual(["5 m"]);
  });

  it("has only the facts and the size it was given", () => {
    expect(
      facts(obstacle({ obstacleType: "road", width: 6, length: 1_532 })),
    ).toEqual({
      [record.type]: [words.shape.type.road],
      [record.length]: ["1,532 m"],
      [record.width]: ["6 m"],
    });
    expect(Object.keys(facts(obstacle({ obstacleType: "canal" })))).toEqual([
      record.type,
    ]);
  });
});

describe("the record of a plot", () => {
  it("says what the site has only when the plot has its own setback", () => {
    const plot = (from: "own" | "site") =>
      facts({
        ...obstacle({ use: "plot" }),
        setback: { distance: 13.5, from, withoutOwn: 6 },
      })[record.setback];

    expect(plot("own")).toEqual(["13.5 m", "elsewhere 6 m"]);
    expect(plot("site")).toEqual(["13.5 m"]);
  });
});
