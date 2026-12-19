import type {
  InsidePlot,
  NotShown,
  Readiness,
} from "../../../src/site/import-summary";
import type { SiteShape } from "../../../src/site/site-map";
import { point, SITE } from "../site-map/site-demo";

// A land file being imported into a project that has a site already. The
// readiness is the API's answer, so it is written here, not worked out.

const many = (n: number, shape: Omit<SiteShape, "id" | "geometry">) =>
  Array.from({ length: n }, (_, i) => ({
    ...shape,
    id: `${shape.use}-${String(i)}`,
    geometry: point(i % 100, i / 100),
  }));

/** The whole file, 1,274 shapes: only its counts show. */
export const WHOLE_FILE: readonly SiteShape[] = [
  ...SITE,
  ...many(42, {
    name: "Tree",
    use: "obstacle",
    obstacleType: "tree",
    height: 9,
    statuses: ["repair"],
  }),
  ...many(1_172, { name: "Polygon", use: "unmarked" }),
  ...many(52, { name: "Stone", use: "left-out" }),
];

export const NOT_READY: Readiness = {
  blockers: [
    { kind: "no-height", count: 1 },
    { kind: "open-defect", count: 2 },
    { kind: "unanswered-match", count: 1 },
  ],
  notices: [
    { kind: "unmarked", count: 1_173 },
    { kind: "line-to-check", count: 1 },
    { kind: "removed", count: 2 },
  ],
};

export const WITH_INSIDE: Readiness = {
  ...NOT_READY,
  notices: [
    { kind: "unmarked", count: 21 },
    { kind: "inside-plot", count: 1_152 },
  ],
};

export const INSIDE: readonly InsidePlot[] = [
  { id: "plot-1", name: "Plot 1", areas: 375, lines: 1, points: 0 },
  { id: "plot-3", name: "Plot 3", areas: 0, lines: 730, points: 46 },
];

export const OUT_OF_DATE: Readiness = {
  ...NOT_READY,
  blockers: [...NOT_READY.blockers, { kind: "out-of-date", count: 1 }],
};

export const READY: Readiness = { blockers: [], notices: [] };

export const NOT_SHOWN: readonly NotShown[] = [
  { kind: "image-overlay", name: "Satellite 2019" },
  { kind: "image-overlay", name: "Drone survey" },
  { kind: "model" },
  { kind: "track", name: "Walk along the edge" },
  { kind: "link", name: "http://example.com/phase2.kml" },
];
