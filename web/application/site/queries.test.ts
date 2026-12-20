import { describe, expect, it } from "vitest";
import type { DraftFacts, SiteImport } from "@/domain/site";
import type { ShapeFilter, SiteBackend } from "./ports";
import { listed } from "./queries";

const factsOf = (...places: number[]): DraftFacts => ({
  version: 3,
  shapes: places.map((place) => ({ place })) as DraftFacts["shapes"],
  madeGeometry: [],
});

/** A backend whose filtered facts answer from this table. */
const backend = (answers: Record<string, number[]>) => {
  const asked: ShapeFilter[] = [];
  const site = {
    facts: (_: string, filter?: ShapeFilter) => {
      asked.push(filter ?? {});
      const key = filter?.insidePlot
        ? `inside-${String(filter.insidePlot)}`
        : (filter?.blocker ?? filter?.notice ?? "all");
      return Promise.resolve(factsOf(...(answers[key] ?? [])));
    },
  } as unknown as SiteBackend;
  return { site, asked };
};

const draft = {
  id: "simp_1",
  readiness: {
    blockers: [
      { kind: "open-defect", count: 1 },
      { kind: "no-height", count: 2 },
      { kind: "no-plot", count: 1 },
    ],
    notices: [],
  },
} as unknown as SiteImport;

describe("the shapes a filter lists", () => {
  it("are, for to-resolve, the shapes of each blocker the draft has, once each", async () => {
    const { site, asked } = backend({
      "open-defect": [4],
      "no-height": [4, 9],
    });

    await expect(listed(site, draft, "to-resolve")).resolves.toEqual([
      "4",
      "9",
    ]);
    // No plot and out of date are about the draft, not about a shape.
    expect(asked).toEqual([
      { blocker: "open-defect" },
      { blocker: "no-height" },
    ]);
  });

  it("are, for inside a plot, the ones inside that plot and not another", async () => {
    const { site, asked } = backend({ "inside-7": [8, 9] });

    await expect(listed(site, draft, "inside-plot", 7)).resolves.toEqual([
      "8",
      "9",
    ]);
    expect(asked).toEqual([{ insidePlot: 7 }]);
  });
});
