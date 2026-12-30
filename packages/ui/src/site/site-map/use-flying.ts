"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { duration, size } from "@rensaar/tokens";
import { fitPadding, fitTo, readMapTokens, startZoom } from "../../map-base";
import { boundsOf } from "../../map-base/geometry";
import { extentOf, markerOf, type SiteMapView } from "./map-data";
import { selectionFit } from "./map-shapes";
import type { SiteShape } from "./types";

export const FLIGHT = Number.parseFloat(duration["duration-slower"]);
/** The closest the map goes when it flies to something small. */
const CLOSE = 19;
/** From this size on the screen a shape can be seen. */
const SEEN = Number.parseFloat(size["target-touch"]) / 2;

/** Moves the map to the shapes: to all of them, to some, and to where it starts. */
export function useFlying(
  map: MapLibre | null,
  own: RefObject<HTMLElement | null>,
  {
    shapes,
    byId,
    view,
    small,
    startAt,
  }: {
    shapes: readonly SiteShape[];
    byId: ReadonlyMap<string, SiteShape>;
    view: SiteMapView;
    /** The controls are few and in the corners. */
    small: boolean;
    /** The shapes to show first. Without them the map starts on everything. */
    startAt: readonly string[] | undefined;
  },
) {
  const fly = useCallback(
    (ids?: readonly string[], duration = FLIGHT) => {
      if (!map || !own.current) return;
      const t = readMapTokens(own.current);
      if (!ids) {
        fitTo(
          map,
          [...byId.values()].flatMap((s) => extentOf(s, view)),
          {
            padding: fitPadding(own.current, t, small),
            duration: FLIGHT,
            maxZoom: CLOSE,
          },
        );
        return;
      }
      const those = ids.flatMap((id) => byId.get(id) ?? []);
      const drawn = those.flatMap((s) => extentOf(s, view));
      const box = boundsOf(drawn);
      if (!box) return;
      const marked = those.some(
        (s) =>
          markerOf(s, view) !== undefined ||
          (s.use === "obstacle" && s.obstacleType !== undefined),
      );
      fitTo(map, drawn, {
        ...selectionFit(
          fitPadding(own.current, t, small, true),
          t,
          marked,
          (box[1] + box[3]) / 2,
        ),
        duration,
      });
    },
    [map, own, byId, view, small],
  );

  /** Whether a shape is in view, and large enough there to see. */
  const isSeen = (id: string) => {
    const shape = byId.get(id);
    const box = shape && boundsOf([shape.geometry]);
    if (!map || !box || !own.current) return true;
    const [a, b] = [
      map.project([box[0], box[3]]),
      map.project([box[2], box[1]]),
    ];
    const { width, height } = own.current.getBoundingClientRect();
    const isIn =
      Math.min(a.x, b.x) >= 0 &&
      Math.max(a.x, b.x) <= width &&
      Math.min(a.y, b.y) >= 0 &&
      Math.max(a.y, b.y) <= height;
    return (
      isIn &&
      (shape.geometry.type === "Point" ||
        Math.hypot(b.x - a.x, b.y - a.y) >= SEEN)
    );
  };

  const start = useRef<() => void>(undefined);
  useEffect(() => {
    start.current = () => {
      if (!map || !own.current) return;
      if (startAt && startAt.length > 0) {
        fly(startAt, 0);
        return;
      }
      const t = readMapTokens(own.current);
      fitTo(
        map,
        shapes.flatMap((s) => extentOf(s, view)),
        {
          padding: fitPadding(own.current, t, small),
          duration: 0,
          maxZoom: startZoom(t),
        },
      );
    };
  });
  // The controls come with the map, so only now is there something to clear.
  useEffect(() => {
    if (map) start.current?.();
  }, [map]);

  return {
    /** Flies to these shapes, or to the whole site. */
    fly,
    /** Flies to a shape, but only when it is out of view or too small to see. */
    show: (id: string) => {
      if (!isSeen(id)) fly([id]);
    },
    zoomBy: (by: number) => {
      map?.easeTo({ zoom: map.getZoom() + by, duration: FLIGHT });
    },
    zoomTo: (zoom: number) => {
      map?.easeTo({ zoom, duration: FLIGHT });
    },
  };
}
