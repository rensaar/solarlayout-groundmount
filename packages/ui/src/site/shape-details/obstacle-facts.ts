import type { ObstacleFact, ObstacleType, SiteShape } from "../site-map";

/** What a person can change on a shape. */
export type ShapeFacts = Partial<
  Pick<
    SiteShape,
    "use" | "name" | "obstacleType" | "height" | "width" | "voltage" | "current"
  >
>;

/** Whether the shape takes this fact as an obstacle of this type: the API's answer. */
export const takes = (
  shape: SiteShape,
  fact: ObstacleFact,
  type = shape.obstacleType,
): boolean =>
  shape.factsTaken
    ?.find((taken) => taken.type === type)
    ?.facts.includes(fact) === true;

/**
 * The facts that a new type does not take, with the values they had, to say
 * what goes and to give back. Undefined when there are none. The API clears
 * them; nothing here does.
 */
export function factsCleared(
  shape: SiteShape,
  type: ObstacleType,
): ShapeFacts | undefined {
  const goes = (fact: ObstacleFact) =>
    takes(shape, fact) && !takes(shape, fact, type);
  const cleared: ShapeFacts = {
    // A voltage that was not given was "not known", which goes too.
    ...(goes("line-voltage") && { voltage: shape.voltage }),
    ...(goes("line-current") &&
      shape.current !== undefined && { current: shape.current }),
    // A height of 0 was never given.
    ...(goes("height") && shape.height && { height: shape.height }),
    ...(goes("width") && shape.width !== undefined && { width: shape.width }),
  };
  return Object.keys(cleared).length > 0 ? cleared : undefined;
}
