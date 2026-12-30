"use client";

import type { KeyboardEvent } from "react";
import type { Map as MapLibre } from "maplibre-gl";
import { distance, anchorOf } from "../../map-base/geometry";
import type { SiteShape } from "./types";
import { FLIGHT } from "./use-flying";
import type { SiteMapChoosing } from "./use-choosing";

/** Which way each arrow moves the map, across and down. */
const ARROWS: Record<string, readonly [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export interface Keys {
  /** What has the keys first while a person draws. Whether a key was its own. */
  drawing: ((event: KeyboardEvent) => boolean) | undefined;
  tools: SiteMapChoosing | undefined;
  /** The shapes in view, which the keys go through. */
  visible: readonly SiteShape[];
  /** Whether the map shows the shapes left out. The keys pass by hidden ones. */
  leftOut: boolean;
  /** The shape that the keys are on. */
  stepped: string | undefined;
  /** The keys went to this shape, or left the one they were on. */
  onStep: (shape: SiteShape | undefined) => void;
  selectedIds: readonly string[];
  /** Takes the selection away. Absent where the page keeps none. */
  onClear: (() => void) | undefined;
  onLook: (id: string) => void;
  fly: (ids?: readonly string[]) => void;
  zoomBy: (by: number) => void;
  /** Lets go of what the pointer holds. Whether there was something to let go. */
  letGo: () => boolean;
}

/** The map's keys: they move it, go from shape to shape, look, choose and undo. */
export function useKeys(
  map: MapLibre | null,
  {
    drawing,
    tools,
    visible,
    leftOut,
    stepped,
    onStep,
    selectedIds,
    onClear,
    onLook,
    fly,
    zoomBy,
    letGo,
  }: Keys,
) {
  const isChoosing = tools?.isOn === true;

  /** To the next shape, from the middle of the map outwards, or back. */
  const step = (by: 1 | -1) => {
    if (!map) return;
    const { lng, lat } = map.getCenter();
    const order = visible
      .filter((s) => leftOut || s.use !== "left-out")
      .map((s) => ({ s, far: distance([lng, lat], anchorOf(s.geometry)) }))
      .sort((a, b) => a.far - b.far)
      .map(({ s }) => s);
    const from = order.findIndex((s) => s.id === stepped);
    const next =
      order[
        from === -1
          ? by === 1
            ? 0
            : order.length - 1
          : (from + by + order.length) % order.length
      ];
    if (next) onStep(next);
  };

  /** Undoes 1 thing at a time. */
  const escape = (): boolean => {
    if (letGo()) return true;
    if (isChoosing) tools.onChange(false);
    else if (stepped) onStep(undefined);
    else if (selectedIds.length > 0 && onClear) onClear();
    else return false;
    return true;
  };

  /** Zoom, and Fit. These also work while a person draws. */
  const zoom = (key: string): boolean => {
    switch (key) {
      case "+":
      case "=":
        zoomBy(1);
        return true;
      case "-":
      case "_":
      case "−":
        zoomBy(-1);
        return true;
      case "f":
        fly();
        return true;
      default:
        return false;
    }
  };

  const act = (event: KeyboardEvent): boolean => {
    if (!map) return false;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (drawing) return drawing(event) || zoom(key);
    const arrow = ARROWS[key];
    if (arrow) {
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      const [x, y] = arrow;
      map.panBy([(x * width) / 4, (y * height) / 4], { duration: FLIGHT });
      return true;
    }
    switch (key) {
      case "z":
        if (selectedIds.length > 0) fly(selectedIds);
        return selectedIds.length > 0;
      case "[":
        step(-1);
        return true;
      case "]":
        step(1);
        return true;
      case "Enter":
        if (stepped === undefined) return false;
        if (isChoosing) tools.onChoose(stepped);
        else onLook(stepped);
        return true;
      case "s":
      case "h":
        if (!tools) return false;
        tools.onChange(key === "s");
        return true;
      case "Escape":
        return escape();
      default:
        return zoom(key);
    }
  };

  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (act(event)) event.preventDefault();
  };
}
