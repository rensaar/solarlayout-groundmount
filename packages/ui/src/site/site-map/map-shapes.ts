import type { Map as MapLibre } from "maplibre-gl";
import {
  closeFit,
  type FitPadding,
  type MapPosition,
  type MapTokens,
} from "../../map-base";
import { areaOf, contains, distanceTo } from "../../map-base/geometry";
import { MARKER_IMAGES } from "./map-icons";
import { hatchImage, markerImage, tagImage } from "./map-images";
import { HIT } from "./map-style";
import type { SiteShape } from "./types";

// The site's pictures and shapes on MapLibre's own map.

/** Draw the hatch, every marker and the name tag at this screen's pixel ratio. */
export function addImages(map: MapLibre, t: MapTokens, icons: Element): void {
  const ratio = window.devicePixelRatio || 1;
  const set = (
    id: string,
    data: ImageData,
    options: NonNullable<Parameters<MapLibre["addImage"]>[2]> = {
      pixelRatio: ratio,
    },
  ) => {
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, data, options);
  };
  set("hatch", hatchImage(t, ratio));
  const tag = tagImage(t, ratio);
  set("tag", tag.data, tag.options);
  for (const { id, tone } of MARKER_IMAGES) {
    const svg = icons.querySelector(`[data-marker="${id}"]`);
    if (svg) set(id, markerImage(t, tone, svg, ratio));
  }
}

export type ScreenBox = [[number, number], [number, number]];

/** The shapes drawn inside a box on the screen, each once. */
export function shapesIn(map: MapLibre, box: ScreenBox): string[] {
  const layers = HIT.filter((id) => map.getLayer(id));
  return [
    ...new Set(
      map
        .queryRenderedFeatures(box, { layers })
        .map((f) => String(f.properties.shape)),
    ),
  ];
}

/**
 * The shapes at a place that someone points at, the one they mean first: a
 * point before a line, a line before an area, and of areas the smallest, which
 * is the one on top of whatever holds it. Of 2 points or 2 lines it is the
 * nearest, as a finger reaches several.
 */
export function shapesUnder(
  map: MapLibre,
  at: { x: number; y: number },
  shapes: ReadonlyMap<string, SiteShape>,
  reach: number,
): string[] {
  const hits = shapesIn(map, [
    [at.x - reach, at.y - reach],
    [at.x + reach, at.y + reach],
  ]).flatMap((id) => shapes.get(id) ?? []);
  const { lng, lat } = map.unproject([at.x, at.y]);
  return inOrder(hits, [lng, lat]).map(({ id }) => id);
}

const RANK = {
  Point: 0,
  LineString: 1,
  MultiLineString: 1,
  Polygon: 2,
} as const;

export function inOrder(
  hits: readonly SiteShape[],
  at: MapPosition,
): SiteShape[] {
  return hits
    .map((shape) => {
      const { geometry } = shape;
      const isArea = geometry.type === "Polygon";
      return {
        shape,
        isBeside: isArea && !contains(geometry, at),
        rank: RANK[geometry.type],
        by: isArea ? areaOf(geometry) : distanceTo(geometry, at),
      };
    })
    .sort(
      (a, b) =>
        Number(a.isBeside) - Number(b.isBeside) ||
        a.rank - b.rank ||
        a.by - b.by,
    )
    .map(({ shape }) => shape);
}

/**
 * Room for a selection: half its line's casing is drawn past its geometry, and
 * half a marker where a shape has one.
 */
export function selectionFit(
  padding: FitPadding,
  t: MapTokens,
  marked: boolean,
  latitude: number,
) {
  const reach =
    t.number("map-casing-width") / 2 +
    (marked ? t.number("map-marker-size") / 2 : 0);
  return closeFit(padding, t, reach, latitude);
}
