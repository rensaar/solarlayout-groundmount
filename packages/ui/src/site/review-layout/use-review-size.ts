"use client";

import { type RefObject, useLayoutEffect, useState } from "react";
import { breakpoint, component } from "@rensaar/tokens";

/** "side" is a phone on its side: as wide as a tablet, with little height. */
export type ReviewSize = "phone" | "side" | "tablet" | "desktop";

const TABLET = Number.parseFloat(breakpoint["bp-tablet"]);
const DESKTOP = Number.parseFloat(breakpoint["bp-desktop"]);
/** Twice the least height of a map. */
const LOW = 2 * Number.parseFloat(component["chart-min-height"]);

/** Which arrangement the page's own size gives it. */
export function useReviewSize(
  element: RefObject<HTMLElement | null>,
): ReviewSize {
  const [size, setSize] = useState<ReviewSize>("desktop");
  useLayoutEffect(() => {
    const el = element.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0)
        setSize(
          width < TABLET
            ? "phone"
            : width >= DESKTOP
              ? "desktop"
              : height > 0 && height < LOW
                ? "side"
                : "tablet",
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return size;
}
