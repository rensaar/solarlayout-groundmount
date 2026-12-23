"use client";

import type { ComponentPropsWithRef, MouseEvent } from "react";
import { Button, cn } from "@rensaar/ui";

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
   * The primary button is pressed again and again, such as Place here, so it
   * keeps its place while others come and go: the row then runs from the right,
   * and a second row goes above it.
   */
  repeats?: boolean;
}

/**
 * The buttons for what is being drawn, at the map's foot: where thumbs are,
 * and clear of the cross at its centre. As others come, the last one stays where
 * it is, or the primary one when it repeats. On a narrow map the first one does,
 * and a second row goes above it. It goes straight into the map's own element.
 */
export function MapDrawActions({
  label,
  primary,
  others,
  repeats = false,
  className,
  ...props
}: MapDrawActionsProps) {
  return (
    // On a narrow map it stops before the zoom column. On others it is above
    // the zoom, as there is no room between that and the legend.
    <div className="pointer-events-none absolute right-3 bottom-map-foot left-2/5 z-sticky mb-16 flex justify-end @max-tablet/map:bottom-map-foot-narrow @max-tablet/map:left-3 @max-tablet/map:mb-0 @max-tablet/map:justify-start @max-tablet/map:pr-3">
      <div
        role="group"
        aria-label={label}
        className={cn(
          "pointer-events-auto flex flex-wrap gap-1 rounded-md p-1 font-sans glass-chrome @max-tablet/map:mr-touch @max-tablet/map:flex-wrap-reverse",
          repeats &&
            "flex-row-reverse flex-wrap-reverse @max-tablet/map:flex-row",
          className,
        )}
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
    </div>
  );
}
