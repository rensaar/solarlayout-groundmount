import type { ObstacleType, SiteShape } from "../site-map";

/** The groups of the list, in their order. */
const GROUPS = [
  "plots",
  "water",
  "buildings",
  "trees",
  "lines",
  "roads",
  "others",
] as const;
export type SiteGroup = (typeof GROUPS)[number];

const GROUP_OF: Record<ObstacleType, SiteGroup> = {
  "water-body": "water",
  stream: "water",
  canal: "water",
  building: "buildings",
  tree: "trees",
  "transmission-line": "lines",
  road: "roads",
  other: "others",
};

export const groupOf = ({ use, obstacleType }: SiteShape): SiteGroup =>
  use === "plot" ? "plots" : GROUP_OF[obstacleType ?? "other"];

/** What is on the site, in groups. A group with nothing in it is left out. */
export const groupsOf = (shapes: readonly SiteShape[]) =>
  GROUPS.map((group) => ({
    group,
    shapes: shapes.filter((shape) => groupOf(shape) === group),
  })).filter(({ shapes }) => shapes.length > 0);
