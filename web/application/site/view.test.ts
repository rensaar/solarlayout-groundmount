import { describe, expect, it } from "vitest";
import type { SiteShape } from "@rensaar/ui/map";
import {
  descriptionOf,
  formatArea,
  formatLength,
  formatLimit,
  latestDrafts,
  revisionsShown,
  siteShapes,
} from "./view";

describe("site values", () => {
  it("shows land in hectares and lengths in metres, with Indian grouping", () => {
    expect(formatArea({ value: 1_124_000, unit: "m2" })).toBe("112.4 ha");
    expect(formatArea({ value: 123_456_789, unit: "m2" })).toBe("12,345.7 ha");
    expect(formatLength({ value: 9120.4, unit: "m" })).toBe("9,120 m");
  });

  it("writes the land file limit as the API's problems do, in binary megabytes", () => {
    expect(formatLimit(25 * 1024 * 1024)).toBe("25 MB");
    expect(formatLimit(512 * 1024)).toBe("0.5 MB");
  });

  it("offers the drafts still in review, newest first", () => {
    const at = (
      id: string,
      state: "draft" | "confirmed" | "discarded",
      createdAt: string,
    ) => ({
      id,
      state,
      createdAt,
      updatedAt: createdAt,
      version: 0,
      source: { date: createdAt, addedBy: "usr_1" },
    });

    const drafts = latestDrafts([
      at("a", "draft", "2026-12-17T10:00:00Z"),
      at("b", "confirmed", "2026-12-18T09:00:00Z"),
      at("c", "draft", "2026-12-18T10:00:00Z"),
      at("d", "discarded", "2026-12-18T11:00:00Z"),
    ]);

    expect(drafts.map((it) => it.id)).toEqual(["c", "a"]);
  });
});

describe("a shape's description, as the API replaces it", () => {
  const line: SiteShape = {
    id: "7",
    name: "TL",
    geometry: {
      type: "LineString",
      coordinates: [
        [0, 0],
        [1, 1],
      ],
    },
    use: "obstacle",
    obstacleType: "transmission-line",
    height: 30,
    voltage: 220,
    current: "AC",
  };

  it("keeps every fact the change leaves alone, in the API's units", () => {
    expect(descriptionOf(line, { name: "TL 2" })).toEqual({
      name: "TL 2",
      obstacle: {
        type: "transmission-line",
        height: { value: 30, unit: "m" },
        lineVoltage: { value: 220_000, unit: "V" },
        lineCurrent: "ac",
      },
    });
  });

  it("clears a fact the change sets to nothing", () => {
    const { obstacle } = descriptionOf(line, { voltage: undefined });

    expect(obstacle?.lineVoltage).toBeUndefined();
    expect(obstacle?.height).toEqual({ value: 30, unit: "m" });
  });

  it("sends a plot's name alone", () => {
    expect(descriptionOf({ ...line, use: "plot" }, { name: "P1" })).toEqual({
      name: "P1",
    });
  });
});

describe("the confirmed site", () => {
  const square = {
    type: "Polygon" as const,
    coordinates: [
      [
        [75.9, 17.6],
        [75.91, 17.6],
        [75.91, 17.61],
        [75.9, 17.6],
      ],
    ] as [number, number][][],
  };

  it("draws its plots and obstacles, with a line of unknown voltage to check", () => {
    const shapes = siteShapes({
      plots: [
        {
          id: "plt_1",
          name: "P1",
          area: { value: 46_000, unit: "m2" },
          perimeter: { value: 880, unit: "m" },
          geometry: square,
        },
      ],
      obstacles: [
        {
          id: "obs_1",
          name: "TL",
          type: "transmission-line",
          height: { value: 30, unit: "m" },
          voltageToCheck: true,
          geometry: square,
        },
        {
          id: "obs_2",
          name: "TL 2",
          type: "transmission-line",
          lineVoltage: { value: 220_000, unit: "V" },
          lineCurrent: "dc",
          height: { value: 30, unit: "m" },
          voltageToCheck: false,
          geometry: square,
        },
      ],
    });

    expect(shapes.map((it) => [it.id, it.use, it.statuses])).toEqual([
      ["plt_1", "plot", undefined],
      ["obs_1", "obstacle", ["to-check"]],
      ["obs_2", "obstacle", undefined],
    ]);
    expect(shapes[2]).toMatchObject({
      voltage: 220,
      current: "DC",
      height: 30,
    });
  });

  it("names who made each revision, in the site's own time", () => {
    const made = (number: number, addedBy: string) => ({
      number,
      createdAt: "2026-12-17T09:02:00Z",
      area: { value: 1, unit: "m2" as const },
      perimeter: { value: 1, unit: "m" as const },
      centroid: {
        type: "Point" as const,
        coordinates: [75.9, 17.6] as [number, number],
      },
      timeZone: "Asia/Kolkata",
      source: {
        date: "2026-12-17T09:02:00Z",
        addedBy,
        file: {
          name: "Solapur.kmz",
          sizeBytes: 2048,
          sha256: "x",
          type: "kmz" as const,
        },
        accuracy: { value: 0.5, unit: "m" as const },
      },
    });

    const shown = revisionsShown([made(2, "usr_me"), made(1, "usr_other")], {
      me: { id: "usr_me", name: "Asha Rao" },
      other: "Another member",
    });

    expect(shown.map((it) => [it.number, it.by])).toEqual([
      [2, "Asha Rao"],
      [1, "Another member"],
    ]);
    expect(shown[0]).toMatchObject({
      time: "17 Dec 2026, 14:32",
      file: {
        name: "Solapur.kmz",
        type: "KMZ",
        size: 2048,
        accuracy: "±0.5 m",
      },
    });
  });
});
