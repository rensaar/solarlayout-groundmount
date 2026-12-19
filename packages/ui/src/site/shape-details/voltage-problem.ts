import type { SiteShape, VoltageToCheck } from "../site-map";
import type { VoltageWords } from "./words";

const PANEL: Record<VoltageToCheck, keyof VoltageWords> = {
  "not-known": "voltageNotKnown",
  "above-table": "voltageAboveTable",
};

/**
 * What to say about lines whose voltage is to check, by the reason the API
 * gives. Undefined without a reason, or when the lines do not share 1.
 */
export function voltageProblem(
  shapes: readonly SiteShape[],
  words: VoltageWords,
): { title: string; body: string } | undefined {
  const reason = shapes[0]?.voltageToCheck;
  return reason && shapes.every((shape) => shape.voltageToCheck === reason)
    ? words[PANEL[reason]]
    : undefined;
}
