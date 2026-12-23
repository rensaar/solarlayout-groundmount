"use client";

import { memo, type ReactNode, type Ref, useId } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { Button, Count, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import type { SiteShape } from "../site-map";
import { sizeGiven } from "../site-map/describe";
import { OBSTACLES } from "../site-map/map-icons";
import type { EditSiteWords } from "./words";

/** Names a row in the page, for the focus to find it. */
export const rowOf = (id: string) => `[data-row="${CSS.escape(id)}"]`;

/** A part of the panel's list, with how many it holds. */
export function Items({
  title,
  count,
  children,
  ref,
}: {
  title: string;
  count: number;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  const id = useId();
  return (
    <section
      ref={ref}
      aria-labelledby={id}
      className="border-b border-default p-4 last:border-b-0"
    >
      <div className="mb-1 flex items-center gap-2">
        <h2
          id={id}
          // Takes the focus when its list has no obstacle left.
          tabIndex={-1}
          className="flex-1 text-sm leading-md font-semibold text-strong focus-visible:focus-inside"
        >
          {title}
        </h2>
        <Count>{formatCount(count)}</Count>
      </div>
      <ul>{children}</ul>
    </section>
  );
}

/** The words of a row. */
export interface SiteItemWords {
  edit: Pick<
    EditSiteWords["edit"],
    "bringBack" | "bringBackOne" | "removeOne"
  > & {
    add: Pick<EditSiteWords["edit"]["add"], "facts">;
  };
  shape: Pick<EditSiteWords["shape"], "type" | "use">;
}

/** The facts that an added obstacle got, or without any its type. */
function gotOf(
  { height, canopyWidth, obstacleType }: SiteShape,
  words: SiteItemWords,
) {
  const { facts } = words.edit.add;
  const got = [
    ...(height === undefined
      ? []
      : [fill(facts.height, { value: String(height) })]),
    ...(canopyWidth === undefined
      ? []
      : [fill(facts.canopyWidth, { value: String(canopyWidth) })]),
  ];
  return got.length > 0
    ? got.join(facts.separator)
    : obstacleType && words.shape.type[obstacleType];
}

/**
 * A plot or an obstacle in the list, to open, with what can be done to it at
 * once. It draws again only when it changes: a site can have thousands.
 */
export const SiteItem = memo(function SiteItem({
  shape,
  removed = false,
  added = false,
  missing,
  size = sizeGiven(shape),
  onSelect,
  onRemove,
  onBringBack,
  words,
}: {
  shape: SiteShape;
  removed?: boolean;
  /** This edit added it. */
  added?: boolean;
  /** What it still lacks: "No type". */
  missing?: string;
  /** At the end of the row: its area or its length, when not given. */
  size?: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  /** Without it, a removed one is not in the list. */
  onBringBack?: (id: string) => void;
  words: SiteItemWords;
}) {
  const { edit } = words;
  const { id, name, use, obstacleType } = shape;
  const what =
    use === "plot"
      ? words.shape.use.plot
      : added
        ? gotOf(shape, words)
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
        {added && obstacleType ? (
          <Icon icon={OBSTACLES[obstacleType].icon} className="text-muted" />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-md text-strong">{name}</span>{" "}
          {what ? (
            <span className="block text-sm text-muted">{what}</span>
          ) : null}
          {missing ? (
            <span className="flex items-center gap-1 text-sm text-warning">
              <Icon icon={TriangleAlert} size="sm" />
              {missing}
            </span>
          ) : null}
        </span>{" "}
        <span className="shrink-0 text-sm text-muted tabular-nums">{size}</span>
      </button>
      {removed ? (
        <Button
          variant="ghost"
          size="sm"
          data-part="act"
          aria-label={fill(edit.bringBackOne, { name })}
          onClick={() => {
            onBringBack?.(id);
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
