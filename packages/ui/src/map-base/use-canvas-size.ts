"use client";

import { type RefObject, useLayoutEffect, useState } from "react";
import { breakpoint, component, size, space } from "@rensaar/tokens";

/** Below this, a map is narrow: its controls are small and in the corners. */
export const TABLET = Number.parseFloat(breakpoint["bp-tablet"]);
/** Below this, a column of tools doesn't fit: a phone on its side. */
const SHORT = 2 * Number.parseFloat(component["chart-min-height"]);
/** Below this, the layers button and a column of 3 zoom buttons meet: a phone's map above a question. */
const TIGHT =
  5 * Number.parseFloat(size["target-touch"]) +
  4 * Number.parseFloat(space["space-3"]);

/**
 * Whether a canvas or a map is narrower than a tablet, or too short for a
 * column of tools, whatever the window's size.
 */
export function useCanvasSize(element: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(false);
  const [short, setShort] = useState(false);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const el = element.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = el;
      setCompact(width > 0 && width < TABLET);
      setShort(height > 0 && height < SHORT);
      setTight(height > 0 && height < TIGHT);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return { compact, short, tight };
}
