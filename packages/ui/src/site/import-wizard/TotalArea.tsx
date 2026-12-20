import type { ComponentPropsWithRef } from "react";
import { cn } from "@rensaar/ui";

export interface TotalAreaProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  /** What it adds up: "Total area of 3 outlines". */
  label: string;
  /** Written out: "283.4 ha". */
  area: string;
  note?: string;
}

/** The figure a person compares with the land they leased. */
export function TotalArea({
  label,
  area,
  note,
  className,
  ...props
}: TotalAreaProps) {
  return (
    <div
      className={cn(
        "grid gap-1 rounded-md border border-default bg-subtle p-4 font-sans",
        className,
      )}
      {...props}
    >
      <p className="text-sm text-muted">{label}</p>
      <p
        className="text-display-sm font-semibold text-strong tabular-nums"
        role="status"
      >
        {area}
      </p>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </div>
  );
}
