"use client";

import {
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { DRAWING } from "./draw-style";
import { drawingFeatures } from "./drawing";
import { setFeatures } from "./map-engine";
import type { MapPoint, MapPosition } from "./types";
import { isTouch, REACH, SLACK, wideCircle } from "./use-drawing";

/** A point that a drag moves. */
export interface MapMoving {
  at: MapPosition;
  /** Where it was let go, until the page has it there. */
  to?: MapPosition;
  onMove: (to: MapPosition) => void;
  /** The width of its ground circle, in metres. */
  circle?: number;
  /** The picture of its marker, by its name on the map. */
  marker?: string;
}

interface Held {
  id: number;
  from: MapPoint;
  /** From the pointer to the point. */
  grip: MapPoint;
  /** Where it is now, once it has moved. */
  to?: MapPosition;
}

/**
 * Moving 1 point by a drag, with a mouse or a finger. It stays where it is
 * until it is let go, and what the pointer holds is drawn as it will be. React
 * hears of it once.
 */
export function useMoving(
  map: MapLibre | null,
  surface: RefObject<HTMLElement | null>,
  moving: MapMoving | undefined,
) {
  const latest = useRef(moving);
  useLayoutEffect(() => {
    latest.current = moving;
  });
  const held = useRef<Held | null>(null);
  const [over, setOver] = useState(false);

  const frame = useRef(0);
  const show = useCallback(() => {
    frame.current = 0;
    if (!map?.getSource(DRAWING)) return;
    const now = latest.current;
    const at = held.current?.to ?? now?.to;
    setFeatures(
      map,
      DRAWING,
      now && at
        ? drawingFeatures({
            form: "point",
            corners: [at],
            circle: wideCircle(map, now.circle),
            icon: now.marker,
          })
        : [],
    );
  }, [map]);
  const draw = useCallback(() => {
    frame.current ||= requestAnimationFrame(show);
  }, [show]);

  const to = moving?.to;
  const active = moving !== undefined;
  useEffect(() => {
    if (active) draw();
  }, [active, to, draw]);
  useEffect(() => {
    if (!map || !active) return;
    // What is held moves, and not the map.
    const hold = (event: { preventDefault: () => void }) => {
      if (held.current) event.preventDefault();
    };
    map.on("mousedown", hold);
    map.on("touchstart", hold);
    map.on("zoom", draw);
    return () => {
      map.off("mousedown", hold);
      map.off("touchstart", hold);
      map.off("zoom", draw);
      held.current = null;
      cancelAnimationFrame(frame.current);
      show();
    };
  }, [map, active, draw, show]);

  const placeOf = (event: PointerEvent): MapPoint => {
    const box = surface.current?.getBoundingClientRect();
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    };
  };
  /** From a place on the screen to the point, when it is near enough to hold. */
  const gripOf = (from: MapPoint, reach: number): MapPoint | undefined => {
    const now = latest.current;
    if (!map || !now) return undefined;
    const [lng, lat] = now.to ?? now.at;
    const on = map.project([lng, lat]);
    const grip = { x: on.x - from.x, y: on.y - from.y };
    return Math.max(Math.abs(grip.x), Math.abs(grip.y)) <= reach
      ? grip
      : undefined;
  };

  /** Lets go of it where it was. Whether there was something to let go. */
  const cancel = () => {
    const was = held.current !== null;
    held.current = null;
    draw();
    return was;
  };

  return {
    /** The pointer is on the point. */
    over: active && over,
    cancel,
    /** Each says whether the event was for the point. */
    onPointerDown(event: PointerEvent<HTMLElement>): boolean {
      const from = placeOf(event);
      const grip = gripOf(from, isTouch(event) ? REACH.touch : REACH.mouse);
      if (event.button !== 0 || !grip) return false;
      held.current = { id: event.pointerId, from, grip };
      event.currentTarget.setPointerCapture(event.pointerId);
      return true;
    },
    onPointerMove(event: PointerEvent<HTMLElement>): boolean {
      const at = placeOf(event);
      const now = held.current;
      if (!now) {
        setOver(!isTouch(event) && gripOf(at, REACH.mouse) !== undefined);
        return false;
      }
      if (now.id !== event.pointerId || !map) return true;
      if (now.to || Math.hypot(at.x - now.from.x, at.y - now.from.y) >= SLACK) {
        now.to = map
          .unproject([at.x + now.grip.x, at.y + now.grip.y])
          .toArray();
        draw();
      }
      return true;
    },
    onPointerUp(event: PointerEvent<HTMLElement>): boolean {
      const now = held.current;
      if (now?.id !== event.pointerId) return false;
      held.current = null;
      if (now.to) latest.current?.onMove(now.to);
      draw();
      return true;
    },
  };
}
