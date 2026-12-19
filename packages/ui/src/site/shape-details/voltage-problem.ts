import type { SiteShape } from "../site-map";
import type { VoltageWords } from "./words";

/**
 * What to say about lines whose voltage the API asks to check: it is not
 * known, or it is above the highest in the default setbacks. Undefined when
 * the API does not ask, or asks for a different reason on each.
 */
export function voltageProblem(
  shapes: readonly SiteShape[],
  words: VoltageWords,
): { title: string; body: string } | undefined {
  if (!shapes.every((shape) => shape.voltageToCheck)) return undefined;
  if (shapes.every((shape) => shape.voltage === undefined))
    return words.voltageNotKnown;
  return shapes.every((shape) => shape.voltage !== undefined)
    ? words.voltageAboveTable
    : undefined;
}
