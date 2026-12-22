"use client";

import {
  type ComponentPropsWithRef,
  type MouseEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button, cn } from "@rensaar/ui";
import { useMergedRefs } from "../lib/refs";
import { besideDrawing, type MapPoint } from "./beside-drawing";
import { fitPadding } from "./fit-padding";
import { readMapTokens } from "./map-tokens";
import { TABLET } from "./use-canvas-size";

export interface MapDrawAction {
  label: string;
  onClick: (event: MouseEvent) => void;
  disabled?: boolean;
}

export interface MapDrawActionsProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "style"
> {
  /** What the buttons are for: "Drawing". */
  label: string;
  /** The button that goes on, such as Finish area. Leave it out until it can. */
  primary?: MapDrawAction;
  /** The others, such as Remove last corner. */
  others: readonly MapDrawAction[];
  /**
   * With a mouse, the drawing's last corner and its centre, on the map's
   * surface. Without it the buttons are at the map's foot, where thumbs are,
   * and the cross at the map's centre is not.
   */
  beside?: { corner: MapPoint; centre: MapPoint };
}

/**
 * The buttons for what is being drawn, on the map (the design system's
 * MapDraw card). It goes straight into the map's own element.
 */
export function MapDrawActions({
  label,
  primary,
  others,
  beside,
  ref,
  className,
  ...props
}: MapDrawActionsProps) {
  const own = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(own, ref);
  const [place, setPlace] = useState({ left: 0, top: 0 });
  // Also when the buttons change, as their size does.
  useLayoutEffect(() => {
    const el = own.current;
    const map = el?.offsetParent;
    if (!beside || !el || !map) return;
    const t = readMapTokens(el);
    const size = { width: map.clientWidth, height: map.clientHeight };
    const next = besideDrawing({
      ...beside,
      buttons: { width: el.offsetWidth, height: el.offsetHeight },
      map: size,
      padding: fitPadding(map, t, size.width < TABLET, true),
      gap: t.number("space-4"),
    });
    setPlace((now) =>
      now.left === next.left && now.top === next.top ? now : next,
    );
  }, [beside, primary, others]);
  const group = (
    <div
      ref={beside ? mergedRef : ref}
      role="group"
      aria-label={label}
      className={cn(
        "flex gap-1 rounded-md p-1 font-sans glass-chrome",
        beside
          ? "absolute z-sticky w-max"
          : "pointer-events-auto flex-wrap @max-tablet/map:mr-touch",
        className,
      )}
      // Where the drawing is.
      style={beside ? place : undefined}
      {...props}
    >
      {primary ? (
        <Button
          variant="primary"
          size="sm"
          className="pointer-coarse:min-h-touch"
          disabled={primary.disabled}
          onClick={primary.onClick}
        >
          {primary.label}
        </Button>
      ) : null}
      {others.map((action) => (
        <Button
          key={action.label}
          variant="ghost"
          size="sm"
          className="pointer-coarse:min-h-touch"
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
  if (beside) return group;
  return (
    // On a narrow map it stops before the zoom column. Until the map is wide,
    // there is no room between the legend and the zoom, so it is above the zoom.
    <div className="pointer-events-none absolute inset-x-3 bottom-map-foot z-sticky flex justify-center @max-wide/map:left-2/5 @max-wide/map:mb-16 @max-wide/map:justify-end @max-tablet/map:bottom-map-foot-narrow @max-tablet/map:left-3 @max-tablet/map:mb-0 @max-tablet/map:justify-start @max-tablet/map:pr-3">
      {group}
    </div>
  );
}
