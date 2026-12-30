"use client";

import { type ComponentPropsWithRef, useId } from "react";
import { Info, TriangleAlert, X } from "lucide-react";
import { Button, cn, Icon } from "@rensaar/ui";
import type { Plural } from "../../lib/words";
import { plural } from "../../lib/words";

/** The part of the app's catalog that the card shows. */
export interface ShapeCardWords {
  card: { close: string; also: string; more: Plural };
}

export interface ShapeCardAction {
  label: string;
  onClick: () => void;
}

export interface ShapeCardProps extends Omit<
  ComponentPropsWithRef<"section">,
  "children"
> {
  words: ShapeCardWords;
  name: string;
  /** What it is: "Area · 31.2 ha · Boundaries". */
  about: string;
  /** What is wrong with it: "Its boundary crosses itself." */
  problem?: string;
  /** What its name says, which may be wrong. */
  hint?: string;
  /** What it is now: "Chosen as your land". */
  state: string;
  /** Changes that. It does the same as the shape's tick. */
  action?: ShapeCardAction;
  /** Leads to more about it, such as its details. */
  link?: ShapeCardAction;
  /** The other shapes at the place that was clicked, the likeliest first. */
  also?: readonly { id: string; name: string }[];
  onLook: (id: string) => void;
  onClose: () => void;
}

/** The other shapes at a place that the card names. The rest are only counted. */
const NAMED = 3;

/**
 * The facts of the shape that a person looks at, at the foot of a panel. It
 * says what the shape is and what it is used for, with 1 button to change that.
 * To look changes nothing. The map says the shape's name to a screen reader.
 */
export function ShapeCard({
  words: { card: say },
  name,
  about,
  problem,
  hint,
  state,
  action,
  link,
  also = [],
  onLook,
  onClose,
  className,
  ...props
}: ShapeCardProps) {
  const title = useId();
  const rest = also.length - NAMED;
  return (
    <section
      aria-labelledby={title}
      className={cn(
        "grid gap-2 border-t border-default bg-surface px-4 py-3 font-sans text-md text-default",
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 id={title} className="font-semibold wrap-anywhere text-strong">
            {name}
          </h3>
          <p className="text-sm wrap-anywhere text-muted tabular-nums">
            {about}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={say.close}
          onClick={onClose}
        >
          <Icon icon={X} />
        </Button>
      </div>
      {problem ? (
        <p className="flex gap-2 text-sm">
          <Icon icon={TriangleAlert} className="shrink-0 text-warning" />
          <span className="min-w-0 wrap-anywhere">{problem}</span>
        </p>
      ) : null}
      {hint ? (
        <p className="flex gap-2 text-sm">
          <Icon icon={Info} className="shrink-0 text-muted" />
          <span className="min-w-0 wrap-anywhere">{hint}</span>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 wrap-anywhere">{state}</p>
        {action ? (
          <Button
            variant="secondary"
            size="sm"
            className="pointer-coarse:min-h-touch"
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        ) : null}
      </div>
      {link ? (
        <div>
          <Button variant="link" onClick={link.onClick}>
            {link.label}
          </Button>
        </div>
      ) : null}
      {also.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 text-sm">
          <span className="text-muted">{say.also}</span>
          {also.slice(0, NAMED).map((it) => (
            <Button
              key={it.id}
              variant="link"
              size="sm"
              className="max-w-full"
              onClick={() => {
                onLook(it.id);
              }}
            >
              <span className="truncate">{it.name}</span>
            </Button>
          ))}
          {rest > 0 ? (
            <span className="text-muted">{plural(rest, say.more)}</span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
