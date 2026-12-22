"use client";

import { memo, type ReactNode, useId } from "react";
import { Trash2 } from "lucide-react";
import { Button, Count, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import type { SiteShape } from "../site-map";
import { sizeGiven } from "../site-map/describe";
import type { EditSiteWords } from "./words";

/** Names a row's parts in the page, for the focus to follow a row to its new place. */
export const rowOf = (id: string) => `[data-row="${CSS.escape(id)}"]`;

/** A part of the panel's list, with how many it holds. */
export function Items({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-b border-default p-4 last:border-b-0"
    >
      <div className="mb-1 flex items-center gap-2">
        <h2
          id={id}
          className="flex-1 text-sm leading-md font-semibold text-strong"
        >
          {title}
        </h2>
        <Count>{formatCount(count)}</Count>
      </div>
      <ul>{children}</ul>
    </section>
  );
}

/**
 * A plot or an obstacle in the list, to open, with what can be done to it at
 * once. It draws again only when it changes: a site can have thousands.
 */
export const SiteItem = memo(function SiteItem({
  shape,
  removed = false,
  onSelect,
  onRemove,
  onBringBack,
  words,
}: {
  shape: SiteShape;
  removed?: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onBringBack: (id: string) => void;
  words: EditSiteWords;
}) {
  const { edit } = words;
  const { id, name, use, obstacleType } = shape;
  const what =
    use === "plot"
      ? words.shape.use.plot
      : obstacleType && words.shape.type[obstacleType];
  return (
    <li
      data-row={id}
      className="flex min-h-touch items-center gap-2 border-b border-default"
    >
      <button
        type="button"
        data-part="open"
        onClick={() => {
          onSelect(id);
        }}
        className="flex min-h-touch min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left hover:bg-state-hover focus-visible:focus-inside"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-md text-strong">{name}</span>{" "}
          {what ? (
            <span className="block text-sm text-muted">{what}</span>
          ) : null}
        </span>{" "}
        <span className="shrink-0 text-sm text-muted tabular-nums">
          {sizeGiven(shape)}
        </span>
      </button>
      {removed ? (
        <Button
          variant="ghost"
          size="sm"
          data-part="act"
          aria-label={fill(edit.bringBackOne, { name })}
          onClick={() => {
            onBringBack(id);
          }}
        >
          {edit.bringBack}
        </Button>
      ) : use === "obstacle" ? (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          data-part="act"
          aria-label={fill(edit.removeOne, { name })}
          onClick={() => {
            onRemove(id);
          }}
        >
          <Icon icon={Trash2} />
        </Button>
      ) : null}
    </li>
  );
});
