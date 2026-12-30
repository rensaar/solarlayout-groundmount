import type { ObstacleFact, ObstacleType, SiteShape } from "../site-map";

/** What a person can change on a shape. */
export type ShapeFacts = Partial<
  Pick<
    SiteShape,
    | "use"
    | "name"
    | "obstacleType"
    | "height"
    | "canopyWidth"
    | "width"
    | "voltage"
    | "current"
  >
> & {
  /** Its own setback in metres. Undefined takes it away. */
  setback?: number;
};

/** What a value of a fact that is a number may be, in the unit of its box: the API's answer. */
export interface FactLimit {
  /** It always has a value, so an empty box changes nothing. */
  required: boolean;
  lowest: number;
  /** Whether it may be the lowest itself. If not, it is above it. */
  lowestAllowed: boolean;
}

/** The voltages to choose from for a line of 1 kind of current, in kV. */
export interface LineVoltages {
  standard: readonly number[];
  /** The one that is taken while the line's own is not known. */
  assumed?: number;
}

export type FactLimits = Readonly<
  Record<Exclude<ObstacleFact, "line-current"> | "setback", FactLimit>
> & { voltages: Readonly<Record<"AC" | "DC", LineVoltages>> };

/** Whether the shape takes this fact as an obstacle of this type: the API's answer. */
export const takes = (shape: SiteShape, fact: ObstacleFact): boolean =>
  shape.factsTaken
    ?.find((taken) => taken.type === shape.obstacleType)
    ?.facts.includes(fact) === true;

/**
 * The facts that go with a shape's type when it gets another, with the values
 * they had, to say what goes and to give back. Undefined when there are none.
 * The API starts the new type with its own facts; nothing here does.
 */
export function factsCleared(shape: SiteShape): ShapeFacts | undefined {
  const goes = (fact: ObstacleFact) => takes(shape, fact);
  const cleared: ShapeFacts = {
    // A voltage that was not given was "not known", which goes too.
    ...(goes("line-voltage") && { voltage: shape.voltage }),
    ...(goes("line-current") &&
      shape.current !== undefined && { current: shape.current }),
    ...(goes("height") && shape.heightGiven && { height: shape.height }),
    ...(goes("canopy-width") &&
      shape.canopyWidth !== undefined && { canopyWidth: shape.canopyWidth }),
    ...(goes("width") && shape.width !== undefined && { width: shape.width }),
    ...(shape.setback?.from === "own" && { setback: shape.setback.distance }),
  };
  return Object.keys(cleared).length > 0 ? cleared : undefined;
}

/**
 * What a setback is measured from on both sides: an obstacle's line, or the
 * edges of the width that it was given. Undefined for a point or an area,
 * which has no sides.
 */
export const sidesOf = (shape: SiteShape): "line" | "width" | undefined =>
  shape.use === "plot" || shape.length === undefined
    ? undefined
    : shape.width === undefined
      ? "line"
      : "width";

/** The types that at least 1 of the shapes can be, by the API's answer. Marking passes over the shapes that cannot. */
export const typesOfAny = (shapes: readonly SiteShape[]) =>
  new Set<ObstacleType>(
    shapes.flatMap((it) => it.factsTaken ?? []).map((it) => it.type),
  );

/** The types that every one of the shapes can be: the API's answer. */
export const typesOf = (shapes: readonly SiteShape[]): ObstacleType[] =>
  (shapes[0]?.factsTaken ?? [])
    .map(({ type }) => type)
    .filter((type) =>
      shapes.every((shape) =>
        shape.factsTaken?.some((taken) => taken.type === type),
      ),
    );
