"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { space } from "@rensaar/tokens";
import type { MapPosition } from "./types";

/** A part of the map's area, in pixels. */
export interface MapArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Kept clear around what is drawn. */
const GAP = Number.parseFloat(space["space-6"]);

/**
 * Whether a message goes to the foot of its room instead of the top. It stays
 * where it is until it covers what is drawn and the other end would not, so
 * that it does not jump from one corner to the next.
 */
export function goesLow(
  low: boolean,
  room: MapArea,
  message: { width: number; height: number },
  drawn: MapArea | undefined,
): boolean {
  if (!drawn) return false;
  const middle = (room.left + room.right) / 2;
  const covers = (top: number) =>
    drawn.left - GAP < middle + message.width / 2 &&
    drawn.right + GAP > middle - message.width / 2 &&
    drawn.top - GAP < top + message.height &&
    drawn.bottom + GAP > top;
  const [atTop, atFoot] = [
    covers(room.top),
    covers(room.bottom - message.height),
  ];
  return low ? !atFoot || atTop : atTop && !atFoot;
}

/** Whether the message in `room` goes to its foot, to be clear of these places on the map. */
export function useClearPlace(
  map: MapLibre | null,
  room: RefObject<HTMLElement | null>,
  places: readonly MapPosition[],
): boolean {
  const [low, setLow] = useState(false);
  const frame = useRef(0);
  const look = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const message = room.current?.firstElementChild;
      if (!map || !room.current || !message) return;
      const on = map.getContainer().getBoundingClientRect();
      const box = room.current.getBoundingClientRect();
      const points = places.map(([lng, lat]) => map.project([lng, lat]));
      const xs = points.map(({ x }) => x + on.left);
      const ys = points.map(({ y }) => y + on.top);
      setLow((now) =>
        goesLow(
          now,
          box,
          message.getBoundingClientRect(),
          points.length === 0
            ? undefined
            : {
                left: Math.min(...xs),
                right: Math.max(...xs),
                top: Math.min(...ys),
                bottom: Math.max(...ys),
              },
        ),
      );
    });
  }, [map, room, places]);
  // After each draw: a longer text or another button makes it larger.
  useEffect(look);
  useEffect(() => {
    map?.on("moveend", look);
    map?.on("resize", look);
    return () => {
      map?.off("moveend", look);
      map?.off("resize", look);
      cancelAnimationFrame(frame.current);
    };
  }, [map, look]);
  return low;
}
