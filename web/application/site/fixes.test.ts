import { describe, expect, it } from "vitest";
import type { Defect, DraftShape, Part } from "@/domain/site";
import { fixesOf, pickTagOf } from "./fixes";

const m = (value: number) => ({ value, unit: "m" as const });
const m2 = (value: number) => ({ value, unit: "m2" as const });

function shape(facts: Partial<DraftShape>): DraftShape {
  return {
    place: 4,
    folder: [],
    kind: "area",
    joinedFrom: [],
    voltageToCheck: false,
    defects: [],
    marks: ["plot", "obstacle", "left-out"],
    notices: [],
    ...facts,
  };
}

const withDefect = (defect: Defect) => shape({ defects: [defect] });
const square: Part["geometry"] = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [0, 0],
    ],
  ],
};

describe("the fix a shape's problem gets", () => {
  it("closes a gap over the limit, and undoes a closed one", () => {
    const gap = { kind: "gap" as const, gap: m(140), gapLimit: m(100) };
    expect(fixesOf(withDefect({ ...gap, state: "open" }))).toEqual([
      { kind: "open-boundary", gap: 140, limit: 100 },
    ]);
    expect(fixesOf(withDefect({ ...gap, state: "resolved" }))).toEqual([
      { kind: "repair-done", defect: "gap", repair: { kind: "gap", gap: 140 } },
    ]);
  });

  it("offers the 2 parts of a boundary that crosses itself, lettered in the map's order", () => {
    const fixes = fixesOf(
      withDefect({
        kind: "self-crossing",
        state: "open",
        loop: m2(400),
        loopLimit: m2(1),
      }),
      [
        { geometry: square, area: m2(9600) },
        { geometry: square, area: m2(400) },
      ],
    );
    expect(fixes).toEqual([
      {
        kind: "crossing",
        limit: 1,
        parts: [
          { index: 0, letter: "A", area: 9600 },
          { index: 1, letter: "B", area: 400 },
        ],
      },
    ]);
  });

  it("names the limit of a loop in a hole only when a loop is the cause", () => {
    const loopInAHole = {
      kind: "other" as const,
      state: "open" as const,
      reason: "loop-in-a-hole" as const,
    };
    expect(
      fixesOf(withDefect({ ...loopInAHole, loop: m2(40), loopLimit: m2(1) })),
    ).toEqual([{ kind: "other", reason: "loop-in-a-hole", limit: 1 }]);
    // A ring with no area: the library cannot say why without a limit (finding 13).
    expect(fixesOf(withDefect(loopInAHole))).toEqual([{ kind: "other" }]);
  });

  it("leaves out a hole whose cut at the edge was undone", () => {
    expect(
      fixesOf(withDefect({ kind: "crossing-hole", state: "open" })),
    ).toEqual([{ kind: "other", reason: "hole-cannot-be-cut" }]);
  });

  it("asks about a proposed match only, with how much it covers", () => {
    const proposed = shape({
      match: { id: "plot_1", state: "proposed", overlap: 0.94 },
    });
    expect(fixesOf(proposed)).toEqual([
      { kind: "proposed-match", land: "plot_1", overlap: 0.94 },
    ]);
    expect(
      fixesOf(shape({ match: { id: "plot_1", state: "confirmed" } })),
    ).toEqual([]);
  });

  it("asks to check a joined plot while the API gives it that notice (Q29, Q47)", () => {
    const joined = { joinedFrom: [7, 8, 9], closingLength: m(212) };
    expect(fixesOf(shape({ ...joined, notices: ["joined-plot"] }))).toEqual([
      { kind: "joined-plot", first: 7, last: 9, closing: 212 },
    ]);
    // Points joined by hand are a plot at once, so they carry no notice.
    expect(fixesOf(shape(joined))).toEqual([]);
  });
});

describe("why a shape can or cannot replace a plot or obstacle", () => {
  const area = shape({});
  const choices = {
    candidates: [
      { place: 4, overlap: 0.93 },
      { place: 5, distance: m(4.8) },
    ],
    notCandidates: [{ place: 6, cause: "too-far" as const, limit: m(10) }],
  };

  it("gives a candidate's overlap, or its distance", () => {
    expect(pickTagOf(area, "plot_1", choices)).toEqual({
      cause: "overlap",
      overlap: 0.93,
    });
    expect(pickTagOf(shape({ place: 5 }), "road_1", choices)).toEqual({
      cause: "distance",
      distance: 4.8,
    });
  });

  it("says when choosing a candidate moves its match from another", () => {
    const matched = shape({ match: { id: "plot_2", state: "confirmed" } });
    expect(pickTagOf(matched, "plot_1", choices)).toEqual({
      cause: "overlap",
      overlap: 0.93,
      movesFrom: "plot_2",
    });
    // Already this land's own match: nothing moves.
    expect(pickTagOf(matched, "plot_2", choices)).toEqual({
      cause: "overlap",
      overlap: 0.93,
    });
  });

  it("gives the API's cause for any other shape, with its limit", () => {
    expect(pickTagOf(shape({ place: 6 }), "road_1", choices)).toEqual({
      cause: "too-far",
      limit: m(10),
    });
    expect(pickTagOf(shape({ place: 9 }), "road_1", choices)).toBeUndefined();
  });
});
