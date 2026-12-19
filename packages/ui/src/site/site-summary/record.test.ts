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
  width: "width",
  voltage: "voltage",
  notKnown: "who knows",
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
  height: 9,
  geometry: along,
  ...more,
});
const facts = (shape: SiteShape) =>
  Object.fromEntries(
    recordOf(shape, words).map(({ term, values }) => [term, values]),
  );

describe("the record of an obstacle", () => {
  it("says a voltage is not known only for a line the API flags", () => {
    const line = obstacle({
      obstacleType: "transmission-line",
      current: "DC",
      voltageToCheck: true,
    });

    expect(facts(line)).toMatchObject({
      [record.voltage]: [record.notKnown],
      [record.current]: [words.details.currents.DC],
    });
    // Above the highest in the default setbacks: flagged, and known.
    expect(facts({ ...line, voltage: 1_500 })).toMatchObject({
      [record.voltage]: ["1500 kV"],
    });
  });

  it("has only the facts and the size it was given", () => {
    expect(
      facts(obstacle({ obstacleType: "road", width: 6, length: 1_532 })),
    ).toEqual({
      [record.type]: [words.shape.type.road],
      [record.length]: ["1,532 m"],
      [record.height]: ["9 m"],
      [record.width]: ["6 m"],
    });
    expect(Object.keys(facts(obstacle({ obstacleType: "canal" })))).toEqual([
      record.type,
      record.height,
    ]);
  });
});
