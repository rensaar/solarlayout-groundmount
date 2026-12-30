"use client";

import { useEffect, useRef } from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { size } from "@rensaar/tokens";
import type { MapPoint } from "../../map-base";
import type { Marquee } from "./marquee";

/** A rectangle drawn on the map, by its edges in degrees. West lies east of east across the 180th meridian. */
export interface SweptArea {
  /** Whether the map shows the shapes left out: hidden ones are not to be selected. */
  leftOut: boolean;
  west: number;
  south: number;
  east: number;
  north: number;
}

/** Choosing shapes on the map with a tool of its own, beside the one that looks and moves. */
export interface SiteMapChoosing {
  /** The tool that chooses is on. A page starts with it off. */
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** A click chose this shape, or takes it out again. */
  onChoose: (id: string) => void;
  /**
   * An area was drawn. Which shapes it holds is a rule, so the page asks for
   * them. Shift and a drag draw one with either tool.
   */
  onSweep: (area: SweptArea, how: "add" | "remove") => void;
}

/** A second click this soon, in milliseconds, and this near belongs to the first. */
const DOUBLE = {
  within: 500,
  near: 4 * Number.parseFloat(size["map-point-radius"]),
};

/**
 * The tool that chooses shapes, with a click or a drawn area. While it is on,
 * the map keeps still under a drag and a double-click.
 */
export function useChoosing(
  map: MapLibre | null,
  tools: SiteMapChoosing | undefined,
  /** Whether the map shows the shapes left out. */
  leftOut: boolean,
) {
  const isChoosing = tools?.isOn === true;

  /** The last click that chose, so that a double-click counts once. */
  const last = useRef({ at: -Infinity, x: 0, y: 0 });
  /** A click chooses the first of these shapes. */
  const chooseAt = (at: MapPoint, [id]: readonly string[]) => {
    const now = performance.now();
    const { at: before, x, y } = last.current;
    const isSecond =
      now - before < DOUBLE.within &&
      Math.hypot(at.x - x, at.y - y) < DOUBLE.near;
    last.current = isSecond
      ? { at: -Infinity, x: 0, y: 0 }
      : { at: now, x: at.x, y: at.y };
    if (!isSecond && id !== undefined) tools?.onChoose(id);
  };
  // A double-click zooms where it changes nothing.
  useEffect(() => {
    if (!map || !isChoosing) return;
    map.doubleClickZoom.disable();
    return () => {
      map.doubleClickZoom.enable();
    };
  }, [map, isChoosing]);

  /** Gives the page the land in a drawn area. */
  const sweep = ({ from, to }: Marquee, how: "add" | "remove") => {
    if (!map) return;
    const [a, b] = [
      map.unproject([from.x, from.y]),
      map.unproject([to.x, to.y]),
    ];
    tools?.onSweep(
      {
        west: Math.min(a.lng, b.lng),
        south: Math.min(a.lat, b.lat),
        east: Math.max(a.lng, b.lng),
        north: Math.max(a.lat, b.lat),
        leftOut,
      },
      how,
    );
  };

  /** Whether a drag draws an area instead of moving the map. */
  const sweeps = useRef((shift: boolean): boolean => shift);
  useEffect(() => {
    sweeps.current = (shift) => tools !== undefined && (isChoosing || shift);
  });
  useEffect(() => {
    if (!map) return;
    // MapLibre asks here before it moves the map. A second finger always may.
    const onMouse = (e: {
      originalEvent: MouseEvent;
      preventDefault(): void;
    }) => {
      if (
        e.originalEvent.button === 0 &&
        sweeps.current(e.originalEvent.shiftKey)
      )
        e.preventDefault();
    };
    const onTouch = (e: {
      originalEvent: TouchEvent;
      preventDefault(): void;
    }) => {
      if (e.originalEvent.touches.length === 1 && sweeps.current(false))
        e.preventDefault();
    };
    map.on("mousedown", onMouse);
    map.on("touchstart", onTouch);
    return () => {
      map.off("mousedown", onMouse);
      map.off("touchstart", onTouch);
    };
  }, [map]);

  return {
    isChoosing,
    /** Whether a drag that starts now draws an area. */
    isSweep: (shift: boolean) => sweeps.current(shift),
    chooseAt,
    sweep,
  };
}
