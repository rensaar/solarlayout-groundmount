import type { Readiness } from "../../../src/site/shape-list/readiness";
import type { ShapeFilter } from "../../../src/site/shape-list";
import type { SiteShape } from "../../../src/site/site-map";
import { PLOT_2, PLOT_3, point, PUMP_HOUSE, SITE } from "../site-map/site-demo";

// The draft of a land file for a project that has a site already. What stops
// its confirmation, and the shapes behind each filter, are the API's answers,
// so they are written here, not worked out.

const tree = (i: number): SiteShape => ({
  id: `tree-${String(i)}`,
  name: `Tree ${String(i)}`,
  folder: ["Obstacles"],
  use: "obstacle",
  obstacleType: "tree",
  height: 9,
  statuses: ["defect"],
  geometry: point(40 * i, 350),
});

export const DRAFT: readonly SiteShape[] = [
  ...SITE.map((shape): SiteShape => {
    if (shape.id === PLOT_2.id)
      return {
        ...shape,
        change: "match",
        areaInFile: "1.74 ha",
        overlaps: [{ id: PLOT_3.id, name: PLOT_3.name, area: 4_000 }],
      };
    return shape;
  }),
  tree(1),
  tree(2),
];

export const READINESS: Readiness = {
  blockers: [
    { kind: "open-defect", count: 2 },
    { kind: "unanswered-match", count: 1 },
    { kind: "no-type", count: 1 },
  ],
  notices: [{ kind: "line-to-check", count: 1 }],
};

/** The shapes the API finds for a filter that the list cannot work out. */
export const FOUND: Partial<Record<ShapeFilter, string[]>> = {
  "to-resolve": ["tree-1", "tree-2", PLOT_2.id, PUMP_HOUSE.id],
  "open-defect": ["tree-1", "tree-2"],
};
