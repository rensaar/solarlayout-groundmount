import { formatArea, formatLength } from "../size";
import { statusesOf } from "./map-data";
import type { SiteShape } from "./types";
import type { SiteMapWords } from "./words";

/** The size a shape was given, in words: its area, or else its length. */
export function sizeGiven({ area, length }: SiteShape): string | undefined {
  if (area !== undefined) return formatArea(area);
  return length === undefined ? undefined : formatLength(length);
}

/** One shape as the live region says it: "Plot 2, plot, 18.6 ha". */
export function describeShape(
  shape: SiteShape,
  words: SiteMapWords["map"]["say"],
): string {
  return [
    shape.name,
    shape.use === "obstacle" && shape.obstacleType
      ? words.obstacle[shape.obstacleType]
      : words.use[shape.use],
    sizeGiven(shape),
    ...statusesOf(shape).map((status) => words.status[status]),
    shape.change === "match" ? words.match : undefined,
  ]
    .filter(Boolean)
    .join(", ");
}
