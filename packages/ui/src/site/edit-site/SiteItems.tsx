"use client";

import { memo } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import type { SiteShape } from "../site-map";
import { sizeGiven } from "../site-map/describe";
import type { EditSiteWords } from "./words";

/** Names a row in the page, for the focus to find it. */
export const rowOf = (id: string) => `[data-row="${CSS.escape(id)}"]`;

/** The words of a row. */
export interface SiteItemWords {
  edit: Pick<
    EditSiteWords["edit"],
    "bringBack" | "bringBackOne" | "removeOne" | "height" | "heightNotGiven"
  >;
  shape: Pick<EditSiteWords["shape"], "type">;
}

/** Its area or its length. A point has only a height. */
const sizeOf = (shape: SiteShape, { edit }: SiteItemWords) =>
  sizeGiven(shape) ??
  (shape.height === undefined
    ? undefined
    : shape.heightGiven === false
      ? edit.heightNotGiven
      : fill(edit.height, { value: String(shape.height) }));

/** What a row says at its end: "Water body · 0.4 ha". */
export const typeAndSize = (
  shape: SiteShape,
  words: SiteItemWords,
  separator: string,
) =>
  [
    shape.obstacleType && words.shape.type[shape.obstacleType],
    sizeOf(shape, words),
  ]
    .filter(Boolean)
    .join(separator);

/**
 * A plot or an obstacle in the list, to open, with what can be done to it at
 * once. It draws again only when it changes: a site can have thousands.
 */
export const SiteItem = memo(function SiteItem({
  shape,
  about,
  missing,
  size,
  onSelect,
  onRemove,
  words,
}: {
  shape: SiteShape;
  /** Under its name: its type, where the list does not say it. */
  about?: string;
  /** What it still lacks: "No type". */
  missing?: string;
  /** At the end of the row, when it is not only its size. */
  size?: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  words: SiteItemWords;
}) {
  const { edit } = words;
  const { id, name, use } = shape;
  return (
    <li
      data-row={id}
      className="flex min-h-touch items-center gap-2 border-t border-default"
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
          <span className="line-clamp-2 text-md wrap-anywhere text-strong">
            {name}
          </span>{" "}
          {about ? (
            <span className="block text-sm text-muted">{about}</span>
          ) : null}
          {missing ? (
            <span className="flex items-center gap-1 text-sm text-warning">
              <Icon icon={TriangleAlert} size="sm" />
              {missing}
            </span>
          ) : null}
        </span>{" "}
        <span className="shrink-0 text-sm text-muted tabular-nums">
          {size ?? sizeOf(shape, words)}
        </span>
      </button>
      {use === "obstacle" ? (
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

/** An obstacle that this edit removed, to bring back. */
export const RemovedItem = memo(function RemovedItem({
  shape,
  size,
  onBringBack,
  words: { edit },
}: {
  shape: SiteShape;
  size: string;
  onBringBack: (id: string) => void;
  words: SiteItemWords;
}) {
  const { id, name } = shape;
  return (
    <li
      data-row={id}
      className="flex min-h-touch items-center gap-2 border-t border-default"
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-md wrap-anywhere text-strong">
          {name}
        </span>{" "}
        <span className="block text-sm text-muted">{size}</span>
      </span>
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
    </li>
  );
});
