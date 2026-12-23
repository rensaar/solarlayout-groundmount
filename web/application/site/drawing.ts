import type { Geometry, ShapeKind } from "@/domain/site";

type Corner = readonly [number, number];

/** What a person drew, finished or not, as the API takes it: an area ends with its first corner again. */
export function drawnGeometry(
  kind: ShapeKind,
  corners: readonly [Corner, ...Corner[]],
): Geometry {
  const [first] = corners;
  const at = ([lng, lat]: Corner): [number, number] => [lng, lat];
  switch (kind) {
    case "point":
      return { type: "Point", coordinates: at(first) };
    case "line":
      return { type: "LineString", coordinates: corners.map(at) };
    case "area":
      return { type: "Polygon", coordinates: [[...corners, first].map(at)] };
  }
}
