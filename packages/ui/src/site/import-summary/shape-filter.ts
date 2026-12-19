import type { BlockerKind, NoticeKind } from "../map/types.ts";

/** A narrower filter: one blocker or notice kind that has shapes, from the import summary. */
export type NarrowFilter = Exclude<
  BlockerKind | NoticeKind,
  "out-of-date" | "no-plot" | "unmarked" | "removed"
>;

/**
 * What the list shows. The first six have a button. "to-resolve" and the
 * narrower filters list the shapes the app found for them.
 */
export type ShapeFilter =
  | "all"
  | "unmarked"
  | "plot"
  | "obstacle"
  | "left-out"
  | "to-resolve"
  | NarrowFilter;
