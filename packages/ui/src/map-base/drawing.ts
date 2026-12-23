import type { MapGeometry, MapPosition } from "./types";

/** A point is placed at once. A line and an area grow corner by corner. */
export type DrawingForm = "point" | "line" | "area";

/** What a feature of a drawing is drawn as. The layers filter on it. */
export interface DrawingFeature {
  type: "Feature";
  properties: {
    kind: "fill" | "edge" | "next" | "ground" | "marker" | "corner" | "ring";
    /** The whole outline is drawn as a problem. */
    problem?: boolean;
    /** The corner that also finishes an area. */
    first?: boolean;
    /** The marker's picture. */
    icon?: string;
  };
  geometry: MapGeometry;
}

const EARTH = 6_371_008.8;
const degrees = (radians: number) => (radians * 180) / Math.PI;
/** Enough that a circle as wide as the screen looks round. */
const SIDES = 64;

/** A circle on the ground, `width` metres across, for drawing only. */
export function circleAround(
  [x, y]: MapPosition,
  width: number,
  sides = SIDES,
): MapGeometry {
  const north = degrees(width / 2 / EARTH);
  const east = north / Math.cos((y * Math.PI) / 180);
  const ring = Array.from({ length: sides }, (_, i): MapPosition => {
    const turn = (2 * Math.PI * i) / sides;
    return [x + east * Math.cos(turn), y + north * Math.sin(turn)];
  });
  return { type: "Polygon", coordinates: [[...ring, ring[0] ?? [x, y]]] };
}

/**
 * What a drawing looks like now (the design system's MapDraw card): what is
 * placed, and what the next click places or draws.
 */
export function drawingFeatures({
  form,
  corners,
  next,
  closes = false,
  problem = false,
  circle,
  icon,
}: {
  form: DrawingForm;
  corners: readonly MapPosition[];
  /** Where the next click goes. Without it nothing follows the pointer. */
  next?: MapPosition;
  /** That is an area's first corner, which gets a ring. */
  closes?: boolean;
  problem?: boolean;
  /** The width of the ground circle of a point, in metres. */
  circle?: number;
  icon?: string;
}): DrawingFeature[] {
  const make = (
    kind: DrawingFeature["properties"]["kind"],
    geometry: MapGeometry,
    rest: Omit<DrawingFeature["properties"], "kind"> = {},
  ): DrawingFeature => ({
    type: "Feature",
    properties: { kind, ...rest },
    geometry,
  });
  if (form === "point") {
    const all = next ? [...corners, next] : corners;
    return all.flatMap((at) => [
      ...(circle === undefined
        ? []
        : [make("ground", circleAround(at, circle))]),
      make("marker", { type: "Point", coordinates: at }, { icon }),
    ]);
  }
  const [first] = corners;
  const last = corners.at(-1);
  if (!first || !last) return [];
  const area = form === "area";
  const all = next ? [...corners, next] : corners;
  const encloses = area && all.length > 2;
  const edge = problem && area ? [...corners, first] : corners;
  // On to the pointer, and for an area back to where it began.
  const ahead = [last, ...(next ? [next] : []), ...(encloses ? [first] : [])];
  return [
    ...(encloses && !problem
      ? [make("fill", { type: "Polygon", coordinates: [[...all, first]] })]
      : []),
    ...(!problem && ahead.length > 1
      ? [make("next", { type: "LineString", coordinates: ahead })]
      : []),
    ...(corners.length > 1
      ? [make("edge", { type: "LineString", coordinates: edge }, { problem })]
      : []),
    ...corners.map((coordinates, i) =>
      make(
        "corner",
        { type: "Point", coordinates },
        { first: area && i === 0 },
      ),
    ),
    ...(closes ? [make("ring", { type: "Point", coordinates: first })] : []),
  ];
}
