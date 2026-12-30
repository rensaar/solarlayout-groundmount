import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type { DraftShape } from "@/domain/site";
import { messages } from "@/lib/messages";
import { formatArea, formatLength } from "./view";

const { card, details, shape: shapeWords } = messages.site;

const KINDS = {
  Point: "point",
  LineString: "line",
  MultiLineString: "line",
  Polygon: "area",
} as const;

/** A shape's area, or its length where its boundary is open or it is a line. */
export const sizeOf = ({ area, length }: SiteShape) =>
  area !== undefined
    ? formatArea({ value: area, unit: "m2" })
    : length !== undefined
      ? formatLength({ value: length, unit: "m" })
      : undefined;

/**
 * What the user reads of a shape that they look at: what it is, what is wrong
 * with it, and what its name says. The API finds the problem and reads the
 * name. What the shape is used for is each step's to say.
 */
export function shapeFacts(
  shape: SiteShape,
  facts?: Pick<DraftShape, "defects" | "namedType">,
) {
  const type = shape.use === "obstacle" ? shape.obstacleType : undefined;
  const open = facts?.defects.find(
    (it) => it.state === "open" || it.state === "undone",
  );
  return {
    about: [
      type ? shapeWords.type[type] : card.kind[KINDS[shape.geometry.type]],
      sizeOf(shape),
      shape.folder?.at(-1),
    ]
      .filter(Boolean)
      .join(details.head.separator),
    problem:
      open &&
      (open.kind === "self-crossing"
        ? card.problem.crossing
        : open.kind === "gap"
          ? card.problem.gap
          : card.problem.other),
    // Its type says more than its name once it has one.
    hint: facts?.namedType && !type ? card.hint[facts.namedType] : undefined,
  };
}
