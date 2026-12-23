import { fill } from "../../lib/words";
import { size } from "@rensaar/tokens";
import { circleAround, type MapPosition, zoomForWidth } from "../../map-base";
import {
  anchorOf,
  areaOf,
  boundsOf,
  contains,
  cornerOf,
  distance,
  middleOf,
  rings,
} from "../../map-base/geometry";
import type {
  ShapeChange,
  ShapeGeometry,
  ShapeStatus,
  ShapeUse,
  SiteShape,
} from "./types";
import type { SiteMapWords } from "./words";

/** Which markers the map shows: what each shape is for, or what changed. */
export type SiteMapView = "use" | "changes";

/** One marker a shape can carry beside its type. */
export type MarkerKind = ShapeStatus | Exclude<ShapeChange, "unchanged">;

const ORDER: readonly ShapeStatus[] = ["defect", "to-check", "repair"];

/** Everything to look at on a shape, the most urgent first. */
export const statusesOf = (shape: SiteShape): ShapeStatus[] =>
  ORDER.filter((status) => shape.statuses?.includes(status));

/** The one marker the map gives a shape, or none. */
export function markerOf(
  shape: SiteShape,
  view: SiteMapView,
): MarkerKind | undefined {
  if (view === "use") return statusesOf(shape)[0];
  return shape.change === "unchanged" ? undefined : shape.change;
}

/** The text on the map: in Changes, the name and what happened to it. */
export function labelOf(
  shape: SiteShape,
  view: SiteMapView,
  words: SiteMapWords["map"]["change"],
): string {
  const name = shape.label ?? shape.name;
  if (view === "use") return name;
  switch (shape.change) {
    case "added":
      return fill(words.added, { name });
    case "removed":
      return fill(words.removed, { name });
    case "corrected":
      return fill(words.corrected, { name });
    case "match":
      return fill(words.match, { name });
    default:
      return name;
  }
}

/** What a feature in the source is drawn as. The layers filter on it. */
export type FeatureKind =
  /** The shape itself. */
  | "shape"
  /** The ground under a tree that is a point. */
  | "canopy"
  /** Where its name, or its type marker, sits. */
  | "label"
  | "type"
  | "status"
  | "defect"
  | "previous"
  | "link";

export interface MapFeature {
  type: "Feature";
  properties: {
    /** The shape it belongs to. Its state (selected, hovered) reaches all of them. */
    shape: string;
    kind: FeatureKind;
    /** "removed" is drawn as an outline, whatever the shape was for. */
    use: ShapeUse | "removed";
    /** "area", "line" or "point". */
    form: "area" | "line" | "point";
    /** The largest plot first; then obstacles; then the rest. */
    sort: number;
    text?: string;
    icon?: string;
    /** The zoom from which it is drawn. */
    from?: number;
    /** The label clears the marker at the same place. */
    below?: boolean;
    /** The marker sits beside the point's own, not on it. */
    beside?: boolean;
  };
  geometry: ShapeGeometry;
}

/** The shape this one is drawn against, in the Changes view. */
const comparedWith = (shape: SiteShape, view: SiteMapView) =>
  view === "changes" &&
  (shape.change === "corrected" || shape.change === "match")
    ? shape.previous
    : undefined;

/** Everything drawn for a shape, to fit a view to. */
export function extentOf(shape: SiteShape, view: SiteMapView): ShapeGeometry[] {
  const compared = comparedWith(shape, view);
  return compared ? [shape.geometry, compared] : [shape.geometry];
}

const FORM = {
  Polygon: "area",
  LineString: "line",
  MultiLineString: "line",
  Point: "point",
} as const;
const RANK: Record<ShapeUse, number> = {
  plot: 0,
  obstacle: 1,
  unmarked: 2,
  "left-out": 2,
};
/** Enough that a canopy looks round. A site can have a great many trees. */
const SIDES = 32;
const MARKER = Number.parseFloat(size["map-marker-size"]);
/** Larger than any area in square metres, so a use always outranks a size. */
const STEP = 1e12;

export const typeIcon = (type: string) => `type-${type}`;
export const markerIcon = (kind: MarkerKind) => `marker-${kind}`;

/**
 * The outer edges of the smaller areas inside each plot and obstacle, which
 * its name keeps off. Only marked areas carry a name far out.
 */
function innerAreas(
  shapes: readonly SiteShape[],
): Map<string, (readonly MapPosition[])[]> {
  const areas = shapes.flatMap((shape) => {
    const { geometry } = shape;
    const box = boundsOf([geometry]);
    return geometry.type === "Polygon" && box
      ? [{ shape, geometry, box, size: areaOf(geometry) }]
      : [];
  });
  const found = new Map<string, (readonly MapPosition[])[]>();
  for (const outer of areas) {
    if (outer.shape.use !== "plot" && outer.shape.use !== "obstacle") continue;
    const [w, s, e, n] = outer.box;
    const inside = areas.flatMap(({ shape, geometry, box, size }) => {
      const [first] = geometry.coordinates;
      return shape !== outer.shape &&
        size < outer.size &&
        box[0] >= w &&
        box[1] >= s &&
        box[2] <= e &&
        box[3] <= n &&
        first?.[0] &&
        contains(outer.geometry, first[0])
        ? [first]
        : [];
    });
    if (inside.length > 0) found.set(outer.shape.id, inside);
  }
  return found;
}

/**
 * The two ends of the line that joins a shape to the one it may match: centre
 * to centre, or for lines and points the two nearest positions.
 */
function linkBetween(
  a: ShapeGeometry,
  b: ShapeGeometry,
): readonly [MapPosition, MapPosition] {
  if (a.type === "Polygon" && b.type === "Polygon")
    return [anchorOf(a), anchorOf(b)];
  let best: readonly [MapPosition, MapPosition] = [anchorOf(a), anchorOf(b)];
  let least = Infinity;
  for (const from of rings(a).flat())
    for (const to of rings(b).flat()) {
      const d = distance(from, to);
      if (d < least) {
        least = d;
        best = [from, to];
      }
    }
  return best;
}

/** Every feature of a site, for the map's one source. */
export function featuresOf(
  shapes: readonly SiteShape[],
  view: SiteMapView,
  words: SiteMapWords["map"]["change"],
): MapFeature[] {
  const inner = innerAreas(shapes);
  return shapes.flatMap((shape) => {
    const removed = view === "changes" && shape.change === "removed";
    const form = FORM[shape.geometry.type];
    const base = {
      shape: shape.id,
      use: removed ? ("removed" as const) : shape.use,
      form,
      sort: RANK[shape.use] * STEP - areaOf(shape.geometry),
    };
    const anchor = anchorOf(shape.geometry, inner.get(shape.id));
    const make = (
      kind: FeatureKind,
      geometry: ShapeGeometry,
      rest: Partial<MapFeature["properties"]> = {},
    ): MapFeature => ({
      type: "Feature",
      properties: { ...base, kind, ...rest },
      geometry,
    });
    const at = (coordinates: typeof anchor): ShapeGeometry => ({
      type: "Point",
      coordinates,
    });
    const typed =
      shape.use === "obstacle" && shape.obstacleType && !removed
        ? shape.obstacleType
        : undefined;
    const marker = markerOf(shape, view);
    // A joined plot has a point on every corner, so its marker takes the middle.
    const joined = marker === "to-check" && shape.joinedFrom !== undefined;
    const list = [
      make("shape", shape.geometry),
      make("label", at(anchor), {
        text: labelOf(shape, view, words),
        below: shape.use === "obstacle" || form !== "area" || joined,
      }),
    ];
    if (
      shape.canopyWidth !== undefined &&
      shape.geometry.type === "Point" &&
      !removed
    )
      list.push(
        make("canopy", circleAround(anchor, shape.canopyWidth, SIDES), {
          form: "area",
          // The marker hides a narrower one. A map's tiles have whole zooms.
          from: Math.floor(zoomForWidth(shape.canopyWidth, MARKER, anchor[1])),
        }),
      );
    if (typed)
      list.push(
        make("type", form === "line" ? shape.geometry : at(anchor), {
          icon: typeIcon(typed),
        }),
      );
    if (view === "use" && shape.defect) list.push(make("defect", shape.defect));
    const compared = comparedWith(shape, view);
    if (compared) list.push(make("previous", compared));
    const link =
      compared && shape.change === "match"
        ? linkBetween(compared, shape.geometry)
        : undefined;
    if (link)
      list.push(make("link", { type: "LineString", coordinates: link }));
    if (marker) {
      const place = link
        ? middleOf(link)
        : (marker === "defect" || marker === "repair") && shape.defect
          ? anchorOf(shape.defect)
          : form === "area" && !joined
            ? cornerOf(shape.geometry)
            : anchor;
      list.push(
        make("status", at(place), {
          icon: markerIcon(marker),
          beside: form === "point" && typed !== undefined && !link,
        }),
      );
    }
    return list;
  });
}
