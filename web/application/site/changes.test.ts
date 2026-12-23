import { describe, expect, it } from "vitest";
import type { SiteChange } from "@/domain/site";
import { changeGroups, closestShapes } from "./changes";

const change = (facts: Partial<SiteChange>): SiteChange => ({
  kind: "unchanged",
  mark: "plot",
  corrected: [],
  ...facts,
});

const NOTHING = { areasToFix: [], plotsToFix: [], questionsOpen: [] };

describe("what an import changes, in groups", () => {
  it("lists all that needs a fix: areas, plots and obstacles", () => {
    const { fix } = changeGroups([], {
      areasToFix: [{ place: 9 }],
      plotsToFix: [{ place: 2 }],
      questionsOpen: [5],
    });
    expect(fix).toEqual([9, 2, 5]);
  });

  it("has the plots of a group before its obstacles", () => {
    const { added, removed } = changeGroups(
      [
        change({ kind: "added", mark: "obstacle", place: 1 }),
        change({ kind: "removed", id: "plot_1" }),
        change({ kind: "added", place: 4 }),
      ],
      NOTHING,
    );
    expect(added.map((it) => it.place)).toEqual([4, 1]);
    expect(removed.map((it) => it.id)).toEqual(["plot_1"]);
  });

  it("tells what the new file no longer has from what was added by hand", () => {
    const { removed, dropped } = changeGroups(
      [
        change({ kind: "removed", id: "obs_1", dropped: true }),
        change({ kind: "removed", id: "obs_2" }),
      ],
      NOTHING,
    );
    expect(removed.map((it) => it.id)).toEqual(["obs_2"]);
    expect(dropped.map((it) => it.id)).toEqual(["obs_1"]);
  });
});

describe("the shapes to choose a plot or obstacle from", () => {
  it("are the first few, and always the one it has", () => {
    const candidates = [2, 3, 1].map((place) => ({ place }));
    expect(closestShapes(candidates, undefined, 2)).toEqual([2, 3]);
    expect(closestShapes(candidates, 1, 2)).toEqual([1, 2]);
  });
});
