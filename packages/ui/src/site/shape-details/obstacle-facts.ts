import type { ObstacleType, SiteShape } from "../site-map";

/** What a person can change on a shape. */
export type ShapeFacts = Partial<
  Pick<
    SiteShape,
    "use" | "name" | "obstacleType" | "height" | "width" | "voltage" | "current"
  >
>;

const WIDE: readonly (ObstacleType | undefined)[] = ["road", "stream", "canal"];

/** A road, stream or canal drawn as a line may have a width. */
export const takesWidth = (shape: SiteShape, type = shape.obstacleType) =>
  (shape.geometry.type === "LineString" ||
    shape.geometry.type === "MultiLineString") &&
  WIDE.includes(type);

export const takesVoltage = (type: ObstacleType | undefined) =>
  type === "transmission-line";

/**
 * The facts that a change of type leaves without a meaning, with their values
 * to give back. Undefined when there are none. Height always stays.
 */
export function factsLost(
  shape: SiteShape,
  type: ObstacleType,
): ShapeFacts | undefined {
  const lost: ShapeFacts = {};
  if (takesVoltage(shape.obstacleType) && !takesVoltage(type)) {
    lost.voltage = shape.voltage;
    lost.current = shape.current ?? "AC";
  }
  if (shape.width !== undefined && !takesWidth(shape, type))
    lost.width = shape.width;
  return Object.keys(lost).length > 0 ? lost : undefined;
}
