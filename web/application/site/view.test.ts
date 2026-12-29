import { describe, expect, it } from "vitest";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import {
  descriptionOf,
  formatLimit,
  revisionsShown,
  savedChanges,
  siteShapes,
} from "./view";

describe("site values", () => {
  it("writes the land file limit as the API's problems do, in binary megabytes", () => {
    expect(formatLimit(25 * 1024 * 1024)).toBe("25 MB");
    expect(formatLimit(512 * 1024)).toBe("0.5 MB");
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
    width: 6,
    voltage: 220,
    current: "AC",
  };

  it("keeps every fact the change leaves alone, in the API's units", () => {
    expect(descriptionOf(line, { name: "TL 2" })).toEqual({
      name: "TL 2",
      obstacle: {
        type: "transmission-line",
        width: { value: 6, unit: "m" },
        lineVoltage: { value: 220_000, unit: "V" },
        lineCurrent: "ac",
      },
    });
  });

  it("sends no fact of the old type with a new one, which starts with its own", () => {
    expect(descriptionOf(line, { obstacleType: "road" })).toEqual({
      name: "TL",
      obstacle: { type: "road" },
    });
    expect(
      descriptionOf(line, { obstacleType: "road", width: 8 }).obstacle,
    ).toEqual({ type: "road", width: { value: 8, unit: "m" } });
  });

  it("sends a setback only with a change of it, and none at all to take it away", () => {
    const own = {
      ...line,
      setback: { distance: 20, from: "own", withoutOwn: 17.5 } as const,
    };

    expect(descriptionOf(own, { voltage: 33 })).not.toHaveProperty("setback");
    expect(descriptionOf(own, { setback: 12 }).setback).toEqual({
      distance: { value: 12, unit: "m" },
    });
    expect(descriptionOf(own, { setback: undefined }).setback).toEqual({});
  });

  it("clears a fact the change sets to nothing", () => {
    const { obstacle } = descriptionOf(line, { voltage: undefined });

    expect(obstacle?.lineVoltage).toBeUndefined();
    expect(obstacle?.width).toEqual({ value: 6, unit: "m" });
  });
});

it("sums up the saved changes, with the old and the new plot setback", () => {
  const kind = (word: string) => ({ one: `# ${word}`, many: `# ${word}s` });
  const words = {
    kinds: {
      added: kind("new"),
      removed: kind("gone"),
      corrected: kind("other"),
      plotSetback: "{before} to {after}",
    },
    separator: ", ",
  };
  const metres = (value: number) => ({ value, unit: "m" as const });
  const counts = { added: 0, removed: 2, corrected: 0, unchanged: 5 };

  expect(
    savedChanges(
      { ...counts, plotSetback: { before: metres(6), after: metres(7.5) } },
      words,
    ),
  ).toBe("2 gones, 6 m to 7.5 m");
  expect(savedChanges(counts, words)).toBe("2 gones");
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

  const setback = (value: number) => ({
    distance: { value, unit: "m" as const },
    from: "default" as const,
    withoutOwn: { value, unit: "m" as const },
  });

  it("draws its plots and obstacles, with a line of unknown voltage to check", () => {
    const shapes = siteShapes({
      plots: [
        {
          id: "plt_1",
          name: "P1",
          area: { value: 46_000, unit: "m2" },
          perimeter: { value: 880, unit: "m" },
          setback: setback(6),
          geometry: square,
        },
      ],
      obstacles: [
        {
          id: "obs_1",
          name: "TL",
          type: "transmission-line",
          voltageToCheck: "not-known",
          assumedVoltage: { value: 132_000, unit: "V" },
          setback: setback(13.5),
          geometry: square,
        },
        {
          id: "obs_2",
          name: "TL 2",
          type: "transmission-line",
          lineVoltage: { value: 220_000, unit: "V" },
          lineCurrent: "dc",
          setback: setback(34.5),
          geometry: square,
        },
      ],
    });

    expect(shapes.map((it) => [it.id, it.use, it.statuses])).toEqual([
      ["plt_1", "plot", undefined],
      ["obs_1", "obstacle", ["to-check"]],
      ["obs_2", "obstacle", undefined],
    ]);
    expect(shapes[1]).toMatchObject({
      assumedVoltage: 132,
      setback: { distance: 13.5, from: "default", withoutOwn: 13.5 },
    });
    expect(shapes[2]).toMatchObject({
      voltage: 220,
      current: "DC",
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
      you: "You",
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
