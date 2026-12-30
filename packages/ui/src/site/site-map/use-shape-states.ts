"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { setFeatures } from "../../map-base";
import type { featuresOf } from "./map-data";
import {
  type Buildable,
  overlayOf,
  type SiteMapOutline,
  type SiteMapPreview,
  taggedOf,
} from "./map-overlay";
import { OVERLAY, SHAPES } from "./map-style";
import type { SiteShape } from "./types";

export interface ShapeStates {
  features: ReturnType<typeof featuresOf>;
  byId: ReadonlyMap<string, SiteShape>;
  /** What is selected, in the file's order. */
  chosen: SiteShape[];
  selected: ReadonlySet<string>;
  /** The points that are chosen so far, in their order. */
  points: SiteShape[];
  pointIds: readonly string[];
  /** The shape under the pointer, or reached with the keys. */
  pointed: string | undefined;
  /** The shape that says its name. */
  named: SiteShape | undefined;
  preview: SiteMapPreview | undefined;
  outlines: readonly SiteMapOutline[] | undefined;
  /** The buildable area, while it shows. */
  buildable: Buildable | undefined;
}

/**
 * Draws the shapes, and how each one stands: selected, pointed at, with its
 * name on a tag or in parts. Returns whether they are drawn, as until then
 * there is nothing to press or to select.
 */
export function useShapeStates(
  map: MapLibre | null,
  {
    features,
    byId,
    chosen,
    selected,
    points,
    pointIds,
    pointed,
    named,
    preview,
    outlines,
    buildable,
  }: ShapeStates,
): boolean {
  useEffect(() => {
    if (map) setFeatures(map, SHAPES, features);
  }, [map, features]);

  const [ready, setReady] = useState<typeof map>(null);
  useEffect(() => {
    if (!map) return;
    const onRender = () => {
      if (!map.isSourceLoaded(SHAPES)) return;
      map.off("render", onRender);
      setReady(map);
    };
    map.on("render", onRender);
    return () => {
      map.off("render", onRender);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    setFeatures(
      map,
      OVERLAY,
      overlayOf({
        shapes: byId,
        selected: chosen,
        named,
        points,
        preview,
        outlines,
        buildable,
      }),
    );
  }, [map, byId, chosen, named, points, preview, outlines, buildable]);

  // Its parts are drawn in its place.
  const previewed = preview && "keep" in preview ? preview.shape : undefined;
  const picked = useRef(new Set<string>());
  useEffect(() => {
    if (!map) {
      picked.current = new Set();
      return;
    }
    const next = new Set([...selected, ...pointIds]);
    if (previewed) next.delete(previewed);
    for (const id of picked.current)
      if (!next.has(id))
        map.removeFeatureState({ source: SHAPES, id }, "selected");
    for (const id of next)
      if (!picked.current.has(id))
        map.setFeatureState({ source: SHAPES, id }, { selected: true });
    picked.current = next;
  }, [map, selected, pointIds, previewed]);

  // Its tag says its name, so its label stands down.
  // The same where its parts have letters.
  const tagged = JSON.stringify([
    ...taggedOf({ selected: chosen, named, preview }).map(({ id }) => id),
    ...(previewed === undefined ? [] : [previewed]),
  ]);
  useEffect(() => {
    if (!map) return;
    const ids = JSON.parse(tagged) as string[];
    for (const id of ids)
      map.setFeatureState({ source: SHAPES, id }, { tagged: true });
    return () => {
      if (!map.getSource(SHAPES)) return;
      for (const id of ids)
        map.removeFeatureState({ source: SHAPES, id }, "tagged");
    };
  }, [map, tagged]);

  useEffect(() => {
    if (!map || previewed === undefined) return;
    map.setFeatureState({ source: SHAPES, id: previewed }, { parted: true });
    return () => {
      if (map.getSource(SHAPES))
        map.removeFeatureState({ source: SHAPES, id: previewed }, "parted");
    };
  }, [map, previewed]);

  const outlined =
    pointed !== undefined && !selected.has(pointed) ? pointed : undefined;
  useEffect(() => {
    if (!map || outlined === undefined) return;
    map.setFeatureState({ source: SHAPES, id: outlined }, { hover: true });
    return () => {
      // The map may have gone in the same breath.
      if (map.getSource(SHAPES))
        map.removeFeatureState({ source: SHAPES, id: outlined }, "hover");
    };
  }, [map, outlined]);

  return map !== null && ready === map;
}
