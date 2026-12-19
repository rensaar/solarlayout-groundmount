import { describe, expect, it } from "vitest";
import type {
  Defect,
  DraftShape,
  Part,
  SiteImport,
  SuggestedOutline,
} from "@/domain/site";
import { fixesOf, pickTagOf, resolvedIn } from "./fixes";

const m = (value: number) => ({ value, unit: "m" as const });
const m2 = (value: number) => ({ value, unit: "m2" as const });

function shape(facts: Partial<DraftShape>): DraftShape {
  return {
    place: 4,
    folder: [],
    kind: "area",
    joinedFrom: [],
    defects: [],
    marks: ["plot", "obstacle", "left-out"],
    marksOff: [],
    joinable: false,
    factsTaken: [],
    blockers: [],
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

  it("offers the fix again after its repair was undone, and says so in place of a limit", () => {
    const gap = { kind: "gap" as const, gap: m(0.4), gapLimit: m(100) };
    expect(fixesOf(withDefect({ ...gap, state: "undone" }))).toEqual([
      { kind: "open-boundary", gap: 0.4, limit: 100, undone: true },
    ]);
    const parts = [
      { geometry: square, area: m2(9600) },
      { geometry: square, area: m2(0.4) },
    ];
    const loop = { kind: "self-crossing" as const, loopLimit: m2(1) };
    expect(
      fixesOf(withDefect({ ...loop, state: "undone" }), parts),
    ).toMatchObject([{ kind: "crossing", undone: true }]);
    expect(
      fixesOf(withDefect({ kind: "crossing-hole", state: "undone" })),
    ).toEqual([{ kind: "other", reason: "hole-cut-undone" }]);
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
    // An edge that encloses no area has no limit (Q51).
    expect(fixesOf(withDefect(loopInAHole))).toEqual([
      { kind: "other", reason: "loop-in-a-hole" },
    ]);
  });
});

describe("why a shape can or cannot replace a plot or obstacle", () => {
  const choices = {
    candidates: [
      { place: 4, overlap: 0.93 },
      { place: 5, distance: m(4.8) },
    ],
    notCandidates: [{ place: 6, cause: "too-far" as const, limit: m(10) }],
  };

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
});

describe("where the count of things to resolve leads", () => {
  const blockers = (...kinds: string[]) =>
    ({
      readiness: { blockers: kinds.map((kind) => ({ kind, count: 1 })) },
    }) as unknown as SiteImport;
  const open = { accepted: false } as SuggestedOutline;
  const accepted = { accepted: true } as SuggestedOutline;
  const onlyLeftOut = {
    accepted: false,
    cannotAccept: "only-left-out",
  } as SuggestedOutline;

  it("is the shapes, when a blocker is about a shape", () => {
    expect(resolvedIn(blockers("no-plot", "open-defect"), [open])).toBe(
      "shapes",
    );
  });

  it("is the outlines, when no plot is marked and an outline can be accepted", () => {
    expect(resolvedIn(blockers("no-plot"), [onlyLeftOut, open])).toBe(
      "outlines",
    );
  });

  it("is the summary otherwise, never an empty list", () => {
    expect(resolvedIn(blockers("no-plot"), [accepted, onlyLeftOut])).toBe(
      "summary",
    );
    expect(resolvedIn(blockers("out-of-date", "no-plot"), [open])).toBe(
      "summary",
    );
  });
});
