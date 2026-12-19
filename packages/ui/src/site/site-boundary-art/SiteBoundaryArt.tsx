import type { ComponentPropsWithRef } from "react";
import { component } from "@rensaar/tokens";
import { cn } from "@rensaar/ui";

export type SiteBoundaryArtProps = Omit<
  ComponentPropsWithRef<"svg">,
  "children"
>;

const COLUMNS = [44, 64, 84, 104];
const ROWS = [38, 52, 66, 80];

/**
 * A site boundary filled with tables, in the style of the library's
 * illustrations. Decoration: the words beside it say what it is about.
 */
export function SiteBoundaryArt({ className, ...props }: SiteBoundaryArtProps) {
  return (
    <svg
      viewBox="0 0 160 120"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-auto w-full", className)}
      {...props}
    >
      <rect
        className="fill-illo-fill-2"
        x="14"
        y="14"
        width="132"
        height="92"
        rx="8"
      />
      <path
        className="fill-none stroke-illo-line opacity-illo-dash"
        strokeWidth={component["illo-stroke"]}
        strokeDasharray={component["illo-dash"]}
        d="M30 30 L128 22 L136 92 L40 100 Z"
      />
      {ROWS.flatMap((y) =>
        COLUMNS.map((x) => (
          <rect
            key={`${String(x)} ${String(y)}`}
            className="fill-illo-accent"
            x={x}
            y={y}
            width="16"
            height="7"
            rx="1"
          />
        )),
      )}
      <circle
        className="fill-illo-fill stroke-illo-line"
        strokeWidth={component["illo-stroke"]}
        cx="128"
        cy="22"
        r="7"
      />
      <circle className="fill-illo-accent" cx="128" cy="22" r="2.5" />
    </svg>
  );
}
