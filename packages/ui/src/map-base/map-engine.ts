import type {
  GeoJSONSource,
  LayerSpecification,
  Map as MapLibre,
  StyleSpecification,
} from "maplibre-gl";
import type { FitPadding } from "./fit-padding";
import { boundsOf } from "./geometry";
import type { MapTokens } from "./map-tokens";
import type { MapGeometry } from "./types";

// What React doesn't need to see: small steps on MapLibre's own map.

/** The distance round the earth at the equator, in metres, as map tiles use it. */
const EQUATOR = 40_075_016.686;
/** MapLibre's zoom 0 is one tile this many pixels wide. */
const TILE = 512;
/** CSS defines 96 px to the inch, and an inch is 0.0254 m. */
const METRES_PER_CSS_PX = 0.0254 / 96;

export const metresPerPixel = (zoom: number, latitude: number): number =>
  (EQUATOR * Math.cos((latitude * Math.PI) / 180)) / (TILE * 2 ** zoom);

/** The zoom at which `width` metres on the ground are `pixels` wide. */
export const zoomForWidth = (
  width: number,
  pixels: number,
  latitude: number,
): number => Math.log2((metresPerPixel(0, latitude) * pixels) / width);

export const scaleAt = (zoom: number, latitude: number): number =>
  metresPerPixel(zoom, latitude) / METRES_PER_CSS_PX;

export const zoomForScale = (scale: number, latitude: number): number =>
  Math.log2(scaleAt(0, latitude) / scale);

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Bring a map to a new style: only what changed, so what is drawn is not
 * sent again. `setStyle` would compare, and then reload, every feature.
 */
export function applyStyle(
  map: MapLibre,
  from: StyleSpecification,
  to: StyleSpecification,
): void {
  for (const layer of from.layers)
    if (!to.layers.some((l) => l.id === layer.id)) map.removeLayer(layer.id);
  for (const id of Object.keys(from.sources))
    if (!same(from.sources[id], to.sources[id])) {
      for (const layer of to.layers)
        if ("source" in layer && layer.source === id && map.getLayer(layer.id))
          map.removeLayer(layer.id);
      map.removeSource(id);
    }
  for (const [id, source] of Object.entries(to.sources))
    if (!map.getSource(id)) map.addSource(id, source);

  // From the top down, so each new layer has the one above it to sit under.
  let above: string | undefined;
  for (const layer of [...to.layers].reverse()) {
    const before = from.layers.find((l) => l.id === layer.id);
    if (!before || !map.getLayer(layer.id)) map.addLayer(layer, above);
    else patchLayer(map, before, layer);
    above = layer.id;
  }
}

type PaintArgs = Parameters<MapLibre["setPaintProperty"]>;
type LayoutArgs = Parameters<MapLibre["setLayoutProperty"]>;

function patchLayer(
  map: MapLibre,
  from: LayerSpecification,
  to: LayerSpecification,
) {
  if ("filter" in to && !same("filter" in from && from.filter, to.filter))
    map.setFilter(to.id, to.filter);
  const paint = (to.paint ?? {}) as Record<string, unknown>;
  const paintBefore = (from.paint ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(paint))
    if (!same(paintBefore[key], value))
      map.setPaintProperty(...([to.id, key, value] as PaintArgs));
  const layout = (to.layout ?? {}) as Record<string, unknown>;
  const layoutBefore = (from.layout ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(layout))
    if (!same(layoutBefore[key], value))
      map.setLayoutProperty(...([to.id, key, value] as LayoutArgs));
}

/** Draw these in one of the map's sources, in place of what it had. */
export function setFeatures(
  map: MapLibre,
  source: string,
  features: readonly {
    type: "Feature";
    properties: object;
    geometry: MapGeometry;
  }[],
): void {
  const data = { type: "FeatureCollection", features };
  // MapLibre's types ask for arrays it may change. It doesn't change them.
  void map
    .getSource<GeoJSONSource>(source)
    ?.setData(data as unknown as Parameters<GeoJSONSource["setData"]>[0]);
}

/** The closest scale in the zoom menu: a close fit never comes closer. */
const CLOSEST_SCALE = 500;

/**
 * Zoom to selection, and flying to one thing, fit what is drawn, not its
 * centre lines, with a wider margin than Fit: what is drawn reaches `reach`
 * pixels past the geometry, and space-6 more stays clear on every side. Never
 * closer than 1 : 500, so a short line or a point keeps its surroundings.
 */
export function closeFit(
  padding: FitPadding,
  t: MapTokens,
  reach: number,
  latitude: number,
): { padding: FitPadding; maxZoom: number } {
  const more = t.number("space-6") + reach;
  return {
    padding: {
      top: padding.top + more,
      right: padding.right + more,
      bottom: padding.bottom + more,
      left: padding.left + more,
    },
    maxZoom: zoomForScale(CLOSEST_SCALE, latitude),
  };
}

export function fitTo(
  map: MapLibre,
  geometries: readonly MapGeometry[],
  options: { padding: FitPadding; duration: number; maxZoom: number },
): void {
  const bounds = boundsOf(geometries);
  if (bounds) map.fitBounds([...bounds], options);
}
