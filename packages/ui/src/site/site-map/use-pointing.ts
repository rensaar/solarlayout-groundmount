"use client";

import {
  type HTMLAttributes,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { size } from "@rensaar/tokens";
import type { MapPoint, useDrawing, useMoving } from "../../map-base";
import { shapesUnder } from "./map-shapes";
import type { Marquee } from "./marquee";
import type { SiteShape } from "./types";
import { type SiteMapChoosing, useChoosing } from "./use-choosing";

const POINT = Number.parseFloat(size["map-point-radius"]);
/** A finger covers more than a mouse's tip does. */
const REACH = { mouse: 0, pen: POINT, touch: 2 * POINT };
/** What a finger can hit, where people ask what each shape is. */
const ASKED = {
  ...REACH,
  mouse: POINT / 2,
  touch: Number.parseFloat(size["target-touch"]) / 2,
};
interface Press extends MapPoint {
  id: number;
  touch: boolean;
  sweeping: boolean;
  moved: boolean;
}

export interface Pointing {
  byId: ReadonlyMap<string, SiteShape>;
  /** The page asks what each shape is. */
  looks: boolean;
  /** Whether the map shows the shapes left out. */
  leftOut: boolean;
  /** The tools to look and to choose with, where the page has them. */
  tools: SiteMapChoosing | undefined;
  /** What has the pointer while a person draws. */
  drawing: ReturnType<typeof useDrawing>["handlers"] | undefined;
  /** The point that a drag moves. It comes before everything else. */
  moving: ReturnType<typeof useMoving>;
  /** A press began, wherever it is. */
  onPress: () => void;
  /** A click looks at the first of these shapes, or at none. */
  onLook: (ids: readonly string[]) => void;
}

/**
 * What a mouse or a finger does on the map: it draws, moves a point, chooses
 * shapes with a click or a drawn area, or looks at one.
 */
export function usePointing(
  map: MapLibre | null,
  host: RefObject<HTMLElement | null>,
  { byId, looks, leftOut, tools, drawing, moving, onPress, onLook }: Pointing,
) {
  const { isChoosing, isSweep, chooseAt, sweep } = useChoosing(
    map,
    tools,
    leftOut,
  );
  const [hovered, setHovered] = useState<string>();
  const [marquee, setMarquee] = useState<Marquee>();
  const press = useRef<Press | null>(null);
  const pointers = useRef(new Set<number>());
  /** Whether the first click of a double-click was the drawing's. */
  const drew = useRef(false);

  const drawingNow = drawing !== undefined;
  // A finger that is down as a drawing starts or stops is let go elsewhere.
  useEffect(() => {
    pointers.current.clear();
    press.current = null;
  }, [drawingNow]);
  // What the pointer was on stands down.
  if (drawing && hovered !== undefined) setHovered(undefined);

  const place = (event: { clientX: number; clientY: number }): MapPoint => {
    const box = host.current?.getBoundingClientRect();
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    };
  };
  const reach = looks ? ASKED : REACH;
  const under = (at: MapPoint, pointerType: string) =>
    map
      ? shapesUnder(
          map,
          at,
          byId,
          pointerType in reach
            ? reach[pointerType as keyof typeof reach]
            : reach.mouse,
        )
      : [];

  const letGo = () => {
    press.current = null;
    setMarquee(undefined);
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    pointers.current.add(event.pointerId);
    onPress();
    // Two fingers move the map, whatever the first had started.
    if (event.button !== 0 || pointers.current.size > 1) {
      moving.cancel();
      letGo();
      return;
    }
    if (moving.onPointerDown(event)) {
      setHovered(undefined);
      return;
    }
    const at = place(event);
    const touch = event.pointerType === "touch";
    press.current = {
      id: event.pointerId,
      ...at,
      touch,
      sweeping: isSweep(event.shiftKey),
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (moving.onPointerMove(event)) return;
    const at = place(event);
    const now = press.current;
    if (!now) {
      if (event.pointerType !== "touch" && event.buttons === 0)
        setHovered(under(at, event.pointerType)[0]);
      return;
    }
    if (now.id !== event.pointerId) return;
    if (!now.moved) {
      const slack = now.touch ? 2 * POINT : POINT;
      if (Math.hypot(at.x - now.x, at.y - now.y) < slack) return;
      now.moved = true;
      setHovered(undefined);
      if (now.sweeping) event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (now.sweeping) setMarquee({ from: { x: now.x, y: now.y }, to: at });
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    pointers.current.delete(event.pointerId);
    if (moving.onPointerUp(event)) return;
    const now = press.current;
    if (now?.id !== event.pointerId) return;
    const hits = now.moved ? [] : under(now, event.pointerType);
    if (now.moved) {
      if (now.sweeping && marquee)
        sweep(marquee, event.altKey ? "remove" : "add");
    } else if (isChoosing) chooseAt(now, hits);
    else onLook(hits);
    letGo();
  };

  const handlers: HTMLAttributes<HTMLElement> = drawing
    ? {
        ...drawing,
        // The point can be dragged while its new place is asked for.
        onPointerDown: (event) => {
          if (!moving.onPointerDown(event)) drawing.onPointerDown(event);
        },
        onPointerMove: (event) => {
          if (!moving.onPointerMove(event)) drawing.onPointerMove(event);
        },
        onPointerUp: (event) => {
          if (!moving.onPointerUp(event)) drawing.onPointerUp(event);
        },
        onPointerCancel: (event) => {
          moving.cancel();
          drawing.onPointerCancel(event);
        },
        onMouseDown: (event) => {
          drew.current = true;
          drawing.onMouseDown(event);
        },
      }
    : {
        onMouseDown: (event) => {
          // The drawing ended with the first click: the second is not a choice.
          if (event.detail > 1 && drew.current) letGo();
          else drew.current = false;
        },
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: (event) => {
          pointers.current.delete(event.pointerId);
          moving.cancel();
          letGo();
        },
        onPointerLeave: () => {
          setHovered(undefined);
        },
      };

  return {
    /** The shape under a mouse. */
    hovered,
    /** The area being drawn. */
    marquee,
    handlers,
    /** Lets go of what the pointer holds. Whether there was something to let go. */
    cancel: (): boolean => {
      if (moving.cancel()) return true;
      if (!marquee) return false;
      letGo();
      return true;
    },
  };
}
