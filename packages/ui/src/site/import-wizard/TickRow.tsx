"use client";

import type { ReactNode } from "react";
import { Checkbox, cn } from "@rensaar/ui";

/**
 * A shape in a list, in 2 parts: its tick chooses it, and its name looks at
 * it, which changes nothing. The row that is looked at has a tint.
 */
export function TickRow({
  id,
  name,
  note,
  isTicked,
  onTick,
  isLookedAt,
  onLook,
  children,
  className,
}: {
  id: string;
  name: string;
  /** At the end of the row: "186.4 ha". */
  note?: string;
  isTicked: boolean;
  onTick: (isTicked: boolean) => void;
  isLookedAt: boolean;
  onLook: (id: string) => void;
  /** Under the name, such as what it still lacks. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <li
      data-row={id}
      className={cn(
        "flex min-h-touch min-w-0 items-stretch gap-1 rounded-sm pl-2",
        isLookedAt && "bg-brand-subtle",
        className,
      )}
    >
      <span className="flex items-center">
        <Checkbox
          className="touch-area"
          checked={isTicked}
          onCheckedChange={onTick}
        >
          <span className="sr-only">{name}</span>
        </Checkbox>
      </span>
      <button
        type="button"
        aria-pressed={isLookedAt}
        onClick={() => {
          onLook(id);
        }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm px-2 text-left hover:bg-state-hover focus-visible:focus-inside"
      >
        <span className="min-w-0 flex-1 wrap-anywhere text-strong">
          {name}
          {children}
        </span>{" "}
        {note ? (
          <span className="shrink-0 text-sm text-muted tabular-nums">
            {note}
          </span>
        ) : null}
      </button>
    </li>
  );
}
