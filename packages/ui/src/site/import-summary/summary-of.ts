import { plural } from "../lib/words.ts";
import { formatCount } from "../map/describe.ts";
import { statusesOf } from "../map/map-data.ts";
import type { SiteShape } from "../map/types.ts";
import type { ImportSummaryWords } from "./words.ts";

/** "1,284" "shapes", then plots, obstacles, not marked, left out and repairs. */
export function countsOf(
  shapes: readonly SiteShape[],
  words: ImportSummaryWords["summary"]["counts"],
): { count: string; label: string }[] {
  const using = (use: SiteShape["use"]) =>
    shapes.filter((shape) => shape.use === use).length;
  const repairs = shapes.filter((s) => statusesOf(s).includes("repair")).length;
  return (
    [
      [shapes.length, words.shapes],
      [using("plot"), words.plots],
      [using("obstacle"), words.obstacles],
      [using("unmarked"), words.unmarked],
      [using("left-out"), words.leftOut],
      [repairs, words.repairs],
    ] as const
  ).map(([n, label]) => ({ count: formatCount(n), label: plural(n, label) }));
}
