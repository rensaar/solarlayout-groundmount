import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import type { SiteShape } from "../site-map";
import type { VoltageWords } from "./words";

/**
 * What to say about lines whose voltage is to check, by the reason the API
 * gives. Undefined without a reason, or when the lines do not share 1.
 */
export function voltageProblem(
  shapes: readonly SiteShape[],
  words: VoltageWords,
): { title: string; body: string } | undefined {
  const [first] = shapes;
  const reason = first?.voltageToCheck;
  const assumed = first?.assumedVoltage;
  const isShared = shapes.every(
    (shape) =>
      shape.voltageToCheck === reason && shape.assumedVoltage === assumed,
  );
  if (!reason || !isShared) return undefined;
  if (reason === "above-table") return words.voltageAboveTable;
  if (assumed === undefined) return words.voltageNotKnown;
  const { title, body } = words.voltageAssumed;
  const voltage = `${formatCount(assumed)} kV`;
  return { title, body: fill(body, { voltage }) };
}
