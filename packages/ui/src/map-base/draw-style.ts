import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  Map as MapLibre,
} from "maplibre-gl";
import type { DrawingFeature } from "./drawing";
import type { MapContent } from "./map-style";
import type { MapTokens } from "./map-tokens";

/** The source of what is being drawn. It is the map's smallest by far. */
export const DRAWING = "drawing";

/** How the ground circle of a point looks: as the shape it becomes. */
export interface GroundLook {
  edge: Parameters<MapTokens["color"]>[0];
  /** A picture that the map has, repeated over it. */
  pattern: string;
}

const CORNER = "drawing-corner";
const FIRST = "drawing-corner-first";

/** Every layer of a drawing, over all else on the map (the MapDraw card). */
export function drawStyle(t: MapTokens, ground: GroundLook): MapContent {
  const casing = t.number("map-casing-width");
  const selection = t.color("color-map-selection");
  const preview = t.number("map-preview-opacity");
  const is = (kind: DrawingFeature["properties"]["kind"]) =>
    ["==", ["get", "kind"], kind] as FilterSpecification;
  const line = (
    id: string,
    kind: DrawingFeature["properties"]["kind"],
    color: string | ExpressionSpecification,
    width: number,
    { dash, opacity = 1 }: { dash?: number[]; opacity?: number } = {},
  ): LayerSpecification[] => {
    const shared = {
      type: "line" as const,
      source: DRAWING,
      filter: is(kind),
    };
    return [
      {
        ...shared,
        id: `${id}-casing`,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": t.color("color-map-casing"),
          "line-width": width + 2 * casing,
          "line-opacity": opacity,
        },
      },
      {
        ...shared,
        id,
        layout: {
          "line-join": "round",
          // Round ends would close the gaps between dashes.
          "line-cap": dash ? "butt" : "round",
        },
        paint: {
          "line-color": color,
          "line-width": width,
          "line-opacity": opacity,
          ...(dash ? { "line-dasharray": dash } : {}),
        },
      },
    ];
  };
  const ring = (color: string, width: number) =>
    ({
      "circle-radius": t.number("map-marker-size") / 2,
      "circle-opacity": 0,
      "circle-stroke-color": color,
      "circle-stroke-width": width,
    }) as const;
  const selected = t.number("map-line-width-selected");
  return {
    sources: {
      [DRAWING]: {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        // Its lines are as exact as they were drawn.
        tolerance: 0,
      },
    },
    layers: [
      {
        id: "drawing-fill",
        type: "fill",
        source: DRAWING,
        filter: is("fill"),
        paint: { "fill-color": t.color("color-map-selection-fill") },
      },
      {
        id: "drawing-ground-fill",
        type: "fill",
        source: DRAWING,
        filter: is("ground"),
        paint: { "fill-pattern": ground.pattern, "fill-opacity": preview },
      },
      ...line(
        "drawing-ground",
        "ground",
        t.color(ground.edge),
        t.number("map-line-width"),
        { opacity: preview },
      ),
      ...line(
        "drawing-next",
        "next",
        selection,
        t.number("map-line-width-thin"),
        { dash: t.dash("map-dash-preview") },
      ),
      ...line(
        "drawing-edge",
        "edge",
        [
          "case",
          ["boolean", ["get", "problem"], false],
          t.color("color-map-defect"),
          selection,
        ],
        t.number("map-line-width-selected"),
      ),
      {
        id: "drawing-corner",
        type: "symbol",
        source: DRAWING,
        filter: is("corner"),
        layout: {
          "icon-image": [
            "case",
            ["boolean", ["get", "first"], false],
            FIRST,
            CORNER,
          ],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        // It is part of the line: it comes and goes with it.
        paint: { "icon-opacity-transition": { duration: 0 } },
      },
      {
        id: "drawing-ring-casing",
        type: "circle",
        source: DRAWING,
        filter: is("ring"),
        paint: {
          ...ring(t.color("color-map-casing"), selected + 2 * casing),
          "circle-radius": t.number("map-marker-size") / 2 - casing,
        },
      },
      {
        id: "drawing-ring",
        type: "circle",
        source: DRAWING,
        filter: is("ring"),
        paint: ring(selection, selected),
      },
      {
        id: "drawing-marker",
        type: "symbol",
        source: DRAWING,
        filter: ["all", is("marker"), ["has", "icon"]] as FilterSpecification,
        layout: {
          "icon-image": ["get", "icon"],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: { "icon-opacity": preview },
      },
    ],
  };
}

/** The squares on a drawing's corners. The first is larger: clicking it finishes an area. */
export function addDrawImages(map: MapLibre, t: MapTokens): void {
  const ratio = window.devicePixelRatio || 1;
  const casing = t.number("map-casing-width");
  // 7 px, and 9 px for the first. The card has these as figures, not as tokens.
  const side =
    2 * t.number("map-line-width-selected") + t.number("map-line-width-hair");
  for (const [id, size] of [
    [CORNER, side],
    [FIRST, side + t.number("map-line-width")],
  ] as const) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.round((size + 2 * casing) * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The map needs a 2D canvas for its corners");
    ctx.fillStyle = t.color("color-map-casing");
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = t.color("color-map-selection");
    ctx.fillRect(casing * ratio, casing * ratio, size * ratio, size * ratio);
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, ctx.getImageData(0, 0, canvas.width, canvas.height), {
      pixelRatio: ratio,
    });
  }
}
