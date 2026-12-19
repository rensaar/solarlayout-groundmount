import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { MapTokens } from "./map-tokens";
import type { MapImagery } from "./types";

/** The imagery's source, and its layer. */
export const IMAGERY = "imagery";

/** What a map draws over its ground, from the bottom up. */
export interface MapContent {
  sources: StyleSpecification["sources"];
  layers: LayerSpecification[];
}

/** The ground, the imagery while there is some, and what is drawn over them. */
export function mapStyle(
  t: MapTokens,
  imagery: Omit<MapImagery, "attribution"> | undefined,
  { sources, layers }: MapContent,
): StyleSpecification {
  return {
    version: 8,
    sources: {
      ...(imagery
        ? {
            [IMAGERY]: {
              type: "raster" as const,
              tiles: [imagery.tiles],
              tileSize: imagery.tileSize ?? 256,
              maxzoom: imagery.maxZoom ?? 19,
            },
          }
        : {}),
      ...sources,
    },
    layers: [
      {
        id: "ground",
        type: "background",
        paint: { "background-color": t.color("color-map-ground") },
      },
      ...(imagery
        ? [
            {
              id: IMAGERY,
              type: "raster" as const,
              source: IMAGERY,
              paint: {
                "raster-saturation": t.number("map-imagery-saturation"),
                "raster-fade-duration": t.number("duration-base"),
              },
            },
          ]
        : []),
      ...layers,
    ],
  };
}
