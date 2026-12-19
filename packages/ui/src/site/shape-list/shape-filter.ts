import type { ListedKind, Readiness } from "../import-summary";
import type { SiteShape } from "../site-map";
import type { FilterKey } from "./words";

/** A narrower filter: 1 kind of blocker or notice, from the import summary. */
export type NarrowFilter =
  | Exclude<ListedKind, "unmarked">
  /** The shapes inside 1 plot that nobody has marked. */
  | "inside-plot"
  /** The ones nobody has marked that are in no plot. */
  | "unmarked-outside";

/** The filters the list can work out from the shapes' use. */
export type UseFilter = "all" | "unmarked" | "plot" | "obstacle" | "left-out";

/**
 * What the list shows. "to-resolve" and the narrower filters list the shapes
 * that the API found for them; the others follow from the shapes' use.
 */
export type ShapeFilter = UseFilter | "to-resolve" | NarrowFilter;

export const isUseFilter = (filter: ShapeFilter): filter is UseFilter =>
  filter === "all" ||
  filter === "unmarked" ||
  filter === "plot" ||
  filter === "obstacle" ||
  filter === "left-out";

export const passes = (shape: SiteShape, filter: UseFilter): boolean =>
  filter === "all" || shape.use === filter;

/** The filters that have a button. */
export const FILTERS = [
  "all",
  "unmarked",
  "plot",
  "obstacle",
  "left-out",
  "to-resolve",
] as const;

const BLOCKERS: readonly ShapeFilter[] = [
  "open-defect",
  "unanswered-match",
  "no-type",
  "no-height",
];

/** The button that is on while a narrower filter is. */
export const buttonOf = (filter: ShapeFilter): (typeof FILTERS)[number] =>
  isUseFilter(filter) || filter === "to-resolve"
    ? filter
    : BLOCKERS.includes(filter)
      ? "to-resolve"
      : "unmarked";

/** How many shapes the API counted for a filter that it works out. */
export function readinessCount(
  readiness: Readiness | undefined,
  filter: "to-resolve" | NarrowFilter,
): number | undefined {
  if (!readiness) return undefined;
  const kinds: readonly string[] =
    filter === "to-resolve"
      ? BLOCKERS
      : [filter === "unmarked-outside" ? "unmarked" : filter];
  return [...readiness.blockers, ...readiness.notices]
    .filter(({ kind }) => kinds.includes(kind))
    .reduce((sum, { count }) => sum + count, 0);
}

/** Where a filter's words are in the catalog. */
export const FILTER_KEYS = {
  all: "all",
  unmarked: "notMarked",
  plot: "plots",
  obstacle: "obstacles",
  "left-out": "leftOut",
  "to-resolve": "toResolve",
  "open-defect": "openDefect",
  "unanswered-match": "unansweredMatch",
  "no-type": "noType",
  "no-height": "noHeight",
  "split-plot": "splitPlot",
  "line-to-check": "lineToCheck",
  "joined-plot": "joinedPlot",
  "inside-plot": "insidePlot",
  "unmarked-outside": "unmarkedOutside",
} as const satisfies Record<ShapeFilter, FilterKey>;
