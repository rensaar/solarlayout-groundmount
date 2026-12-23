"use client";

import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { size, space } from "@rensaar/tokens";
import { DRAWING } from "./draw-style";
import { type DrawingForm, drawingFeatures } from "./drawing";
import { metresPerPixel, setFeatures } from "./map-engine";
import type { MapPoint, MapPosition } from "./types";

/** What a person draws on the map. The page keeps the corners and says what can be finished. */
export interface MapDrawing {
  form: DrawingForm;
  /**
   * What is placed so far. Keep the same array while it is the same. For a
   * point, those that the page has yet to add: each click places 1 more.
   */
  corners: readonly MapPosition[];
  /** A corner was placed, moved or removed. Change `corners` at once: the next click may come before a transition ends. */
  onCornersChange: (corners: MapPosition[]) => void;
  /**
   * The drawing has a problem to put right first: its outline is drawn as one,
   * and no corner is added until it is gone. A corner can move or go.
   */
  problem?: boolean;
  /**
   * Whether the drawing can be finished: "waits" shows the button for it, but
   * not yet to press. Without it there is no button.
   */
  finish?: "ready" | "waits";
  onFinish: () => void;
  /** The person wants to stop drawing. */
  onStop: () => void;
  /** The width of a point's ground circle, in metres. */
  circle?: number;
  /** The picture of a point's marker, by its name on the map. */
  marker?: string;
  words: MapDrawingWords;
}

export interface MapDrawingWords {
  /** Places what is at the cross: "Place corner". */
  place: string;
  /** "Finish area". A point has none. */
  finish?: string;
  /** "Remove last corner". A point has none. */
  removeLast?: string;
  cancel: string;
}

const MARKER = Number.parseFloat(size["map-marker-size"]);
/** How near a corner a press is on it: half of the smallest target. */
export const REACH = {
  mouse: Number.parseFloat(size["target-compact"]) / 2,
  touch: Number.parseFloat(size["target-touch"]) / 2,
};
/** From this many corners an area has a side to close. */
const ENCLOSES = 3;
/** A press that moves less than this is a click. */
export const SLACK = Number.parseFloat(size["map-point-radius"]);
/** How far an arrow key moves the map under the cross. */
const NUDGE = Number.parseFloat(space["space-4"]);

export const isTouch = (event: PointerEvent) => event.pointerType === "touch";
/** A point's ground circle, once it is wider than the marker. */
export const wideCircle = (map: MapLibre, width: number | undefined) =>
  width !== undefined &&
  width / metresPerPixel(map.getZoom(), map.getCenter().lat) > MARKER
    ? width
    : undefined;
/** The second click of a double-click, which places no second point. For a line and an area it finishes. */
const isAgain = (event: MouseEvent, drawing: MapDrawing | undefined) =>
  drawing?.form === "point" && event.detail > 1;

interface Press {
  id: number;
  from: MapPoint;
  moved: boolean;
  /** The corner that is held, and where it is now. */
  corner?: { index: number; at: MapPosition; grip: MapPoint };
}

/**
 * Drawing on a map, with a mouse, touch or the keyboard. A mouse places what is
 * under its pointer. With touch and keys a cross stands at the map's centre, and
 * the map moves under it. What follows the pointer is drawn by the map, at most
 * once a frame, and React hears only of what was placed.
 */
export function useDrawing(
  map: MapLibre | null,
  surface: RefObject<HTMLElement | null>,
  drawing: MapDrawing | undefined,
) {
  const latest = useRef(drawing);
  useLayoutEffect(() => {
    latest.current = drawing;
  });
  const pointer = useRef<MapPoint | null>(null);
  const press = useRef<Press | null>(null);
  const pointers = useRef(new Set<number>());
  /** The corners that the person asked to finish before that was known to be possible. */
  const wish = useRef<readonly MapPosition[] | null>(null);
  const [cross, setCross] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches,
  );
  const crossed = useRef(cross);
  const aim = (at: "cross" | "pointer") => {
    crossed.current = at === "cross";
    setCross(at === "cross");
  };
  /** The pointer is on a corner, which it can move. */
  const [over, setOver] = useState(false);
  /** The pointer is on an area's first corner, where a click finishes it. */
  const [closing, setClosing] = useState(false);

  /** The corner at a place on the screen, the last placed first. */
  const cornerAt = useCallback(
    (at: MapPoint, reach: number): number => {
      const { corners = [], form } = latest.current ?? {};
      if (!map || form === "point") return -1;
      return corners.findLastIndex(([lng, lat]) => {
        const p = map.project([lng, lat]);
        return Math.max(Math.abs(p.x - at.x), Math.abs(p.y - at.y)) <= reach;
      });
    },
    [map],
  );

  // --- What is drawn -------------------------------------------------------

  const frame = useRef(0);
  const show = useCallback(() => {
    frame.current = 0;
    if (!map?.getSource(DRAWING)) return;
    const now = latest.current;
    if (!now) {
      setFeatures(map, DRAWING, []);
      return;
    }
    const { form, corners, problem, circle, marker: icon } = now;
    const held = press.current?.corner;
    const under = (): MapPosition | undefined => {
      if (problem || held) return undefined;
      if (crossed.current) return map.getCenter().toArray();
      if (!pointer.current) return undefined;
      const first = corners[0];
      if (
        form === "area" &&
        first &&
        corners.length >= ENCLOSES &&
        cornerAt(pointer.current, REACH.mouse) === 0
      )
        return first;
      return map.unproject([pointer.current.x, pointer.current.y]).toArray();
    };
    const next = under();
    const closes = form === "area" && next !== undefined && next === corners[0];
    setClosing(closes);
    setFeatures(
      map,
      DRAWING,
      drawingFeatures({
        form,
        corners: held ? corners.with(held.index, held.at) : corners,
        next,
        closes,
        problem,
        circle: wideCircle(map, circle),
        icon,
      }),
    );
  }, [map, cornerAt]);
  const draw = useCallback(() => {
    frame.current ||= requestAnimationFrame(show);
  }, [show]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [show],
  );
  useEffect(draw, [draw, drawing, cross]);

  const active = drawing !== undefined;
  useEffect(() => {
    if (!map || !active) return;
    const down = pointers.current;
    // A corner that is held moves, and not the map.
    const hold = (event: { preventDefault: () => void }) => {
      if (press.current?.corner) event.preventDefault();
    };
    map.on("move", draw);
    map.on("mousedown", hold);
    map.on("touchstart", hold);
    // Two quick clicks finish a drawing.
    map.doubleClickZoom.disable();
    return () => {
      map.off("move", draw);
      map.off("mousedown", hold);
      map.off("touchstart", hold);
      map.doubleClickZoom.enable();
      pointer.current = null;
      press.current = null;
      setClosing(false);
      // A finger that is down now is let go when nobody listens here.
      down.clear();
      wish.current = null;
    };
  }, [map, active, draw]);

  // --- Placing -------------------------------------------------------------

  const finish = useCallback(() => {
    const now = latest.current;
    if (!now || now.form === "point" || now.problem) return;
    if (now.finish === "ready") now.onFinish();
    else wish.current = now.corners;
  }, []);
  useEffect(() => {
    if (!drawing || wish.current !== drawing.corners) return;
    if (drawing.problem) wish.current = null;
    else if (drawing.finish === "ready") {
      wish.current = null;
      drawing.onFinish();
    }
  }, [drawing]);

  /** Places a corner, or finishes on the last one or on an area's first. */
  const put = useCallback(
    (at: MapPoint) => {
      const now = latest.current;
      if (!map || !now || now.problem) return;
      const on = cornerAt(at, REACH.mouse);
      if (on === -1)
        now.onCornersChange([
          ...now.corners,
          map.unproject([at.x, at.y]).toArray(),
        ]);
      else if (
        on === now.corners.length - 1 ||
        (on === 0 && now.form === "area")
      )
        finish();
    },
    [map, cornerAt, finish],
  );
  const place = useCallback(
    (event?: MouseEvent) => {
      if (!map || (event && isAgain(event, latest.current))) return;
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      put({ x: width / 2, y: height / 2 });
    },
    [map, put],
  );
  const removeLast = useCallback(() => {
    const now = latest.current;
    if (!now || now.form === "point" || now.corners.length === 0) return;
    now.onCornersChange(now.corners.slice(0, -1));
    // The button for it goes with the last one.
    if (now.corners.length === 1)
      surface.current?.focus({ preventScroll: true });
  }, [surface]);

  // --- The pointer ---------------------------------------------------------

  const at = (event: PointerEvent): MapPoint => {
    const box = surface.current?.getBoundingClientRect();
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    };
  };
  const letGo = () => {
    press.current = null;
    draw();
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pointers.current.add(event.pointerId);
      // Two fingers move the map, whatever the first had started.
      if (event.button !== 0 || pointers.current.size > 1) {
        letGo();
        return;
      }
      aim(isTouch(event) ? "cross" : "pointer");
      const from = at(event);
      const index = cornerAt(from, isTouch(event) ? REACH.touch : REACH.mouse);
      const corner = latest.current?.corners[index];
      const on = corner && map?.project([corner[0], corner[1]]);
      press.current = {
        id: event.pointerId,
        from,
        moved: false,
        corner:
          corner && on
            ? {
                index,
                at: corner,
                grip: { x: on.x - from.x, y: on.y - from.y },
              }
            : undefined,
      };
      if (corner) event.currentTarget.setPointerCapture(event.pointerId);
    },
    // Only this event has the click's count. It comes after the pointer's own.
    onMouseDown: (event: MouseEvent<HTMLElement>) => {
      if (isAgain(event, latest.current)) press.current = null;
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const to = at(event);
      const now = press.current;
      if (!isTouch(event)) {
        const from = pointer.current;
        // A page that moves under a pointer at rest is not the person's doing.
        if (from && from.x === to.x && from.y === to.y) return;
        pointer.current = to;
        aim("pointer");
        if (!now) setOver(cornerAt(to, REACH.mouse) !== -1);
      }
      if (now?.id === event.pointerId) {
        now.moved ||= Math.hypot(to.x - now.from.x, to.y - now.from.y) >= SLACK;
        if (now.moved && now.corner && map)
          now.corner.at = map
            .unproject([to.x + now.corner.grip.x, to.y + now.corner.grip.y])
            .toArray();
      }
      draw();
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      pointers.current.delete(event.pointerId);
      const now = press.current;
      if (now?.id !== event.pointerId) return;
      press.current = null;
      const { corner, moved, from } = now;
      const corners = latest.current?.corners;
      if (moved && corner && corners)
        latest.current?.onCornersChange(corners.with(corner.index, corner.at));
      // On touch only the button places: a finger moves the map.
      else if (!moved && !isTouch(event)) put(from);
      draw();
    },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => {
      pointers.current.delete(event.pointerId);
      letGo();
    },
    onPointerLeave: () => {
      pointer.current = null;
      setOver(false);
      draw();
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      // Someone who comes with the keyboard has no pointer to look for.
      if (event.currentTarget.matches(":focus-visible")) aim("cross");
    },
  };

  // --- The keyboard --------------------------------------------------------

  /** Whether the key was the drawing's. */
  const onKey = (event: KeyboardEvent): boolean => {
    const now = latest.current;
    if (!map || !now) return false;
    const move = (x: number, y: number) => {
      aim("cross");
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      // At once, so that a key that is held keeps its pace.
      map.panBy(
        event.shiftKey
          ? [(x * width) / 4, (y * height) / 4]
          : [x * NUDGE, y * NUDGE],
        { duration: 0 },
      );
      return true;
    };
    switch (event.key) {
      case "ArrowLeft":
        return move(-1, 0);
      case "ArrowRight":
        return move(1, 0);
      case "ArrowUp":
        return move(0, -1);
      case "ArrowDown":
        return move(0, 1);
      case "Enter":
        if (event.repeat) return true;
        if (crossed.current) place();
        else finish();
        return true;
      case "Escape":
        if (press.current?.corner) letGo();
        else if (now.form !== "point" && now.corners.length > 0) removeLast();
        else now.onStop();
        return true;
      default:
        return false;
    }
  };

  return { cross, over, closing, handlers, onKey, place, finish, removeLast };
}
