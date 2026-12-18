import { describe, expect, it } from "vitest";
import type { DraftMap, SiteImport } from "@/domain/site";
import type { ShapeFilter, SiteBackend } from "./ports";
import { listed } from "./queries";

const mapOf = (...places: number[]): DraftMap => ({
  version: 3,
  features: places.map((place) => ({
    id: place,
    geometry: { type: "Point", coordinates: [0, 0] },
    properties: { place, folder: [], kind: "point", defects: [] },
  })),
});

/** A backend whose filtered map reads answer from this table. */
const backend = (answers: Record<string, number[]>) => {
  const asked: ShapeFilter[] = [];
  const site = {
    map: (_: string, filter?: ShapeFilter) => {
      asked.push(filter ?? {});
      const key = filter?.blocker ?? filter?.notice ?? "all";
      return Promise.resolve(mapOf(...(answers[key] ?? [])));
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

  it("ask the backend for a notice by its kind", async () => {
    const { site, asked } = backend({ "line-to-check": [7] });

    await expect(listed(site, draft, "line-to-check")).resolves.toEqual(["7"]);
    expect(asked).toEqual([{ notice: "line-to-check" }]);
  });
});
