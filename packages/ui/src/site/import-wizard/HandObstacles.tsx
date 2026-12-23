"use client";

import { type RefObject, useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import { Button, Count, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import { rowOf, SiteItem } from "../edit-site/SiteItems";
import type { SiteShape } from "../site-map";
import { sizeGiven } from "../site-map/describe";
import type { ObstacleGroupsWords } from "./words";

/** Obstacles that the person added by hand before this file. */
export interface HandObstacles {
  shapes: readonly SiteShape[];
  /** What 1 of them still lacks: "Voltage to check". */
  missing?: (shape: SiteShape) => string | undefined;
  onRemove: (id: string) => void;
}

/** Rows shown at a time. */
const PAGE = 100;

/** The heading over a part of the step, with how many it holds. */
export function SectionHead({
  id,
  title,
  count,
}: {
  id?: string;
  title: string;
  count: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <h3 id={id} className="font-semibold text-strong">
        {title}
      </h3>
      <Count>{formatCount(count)}</Count>
    </div>
  );
}

/** Says how many obstacles added by hand are not on the new land. */
export function LeftOutNote({ children }: { children: string }) {
  return (
    <p role="status" className="flex gap-2">
      <Icon icon={Info} className="mt-0.5 shrink-0 text-muted" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** What was added by hand and is kept, each with its Remove, and how many are left out. */
export function HandSection({
  words,
  byHand,
  leftOut,
  onOpen,
  panel,
  pending,
}: {
  words: ObstacleGroupsWords;
  byHand?: HandObstacles;
  leftOut?: string;
  onOpen?: (id: string) => void;
  /** The step, whose title takes the focus once none is left. */
  panel: RefObject<HTMLElement | null>;
  /** A change is on its way. */
  pending: boolean;
}) {
  const say = words.wizard.obstacles;
  const heading = useId();
  const [shown, setShown] = useState(PAGE);
  const shapes = byHand?.shapes ?? [];
  /** The one that was removed, and the others, the nearest after it first. */
  const leaving = useRef<{ id: string; near: readonly string[] }>(undefined);
  useEffect(() => {
    const gone = leaving.current;
    // The change is still on its way, so its row is where it was.
    if (gone === undefined || shapes.some(({ id }) => id === gone.id)) return;
    leaving.current = undefined;
    // Someone may have gone on already, such as to the map.
    if (document.activeElement !== document.body) return;
    const there = new Set(shapes.map(({ id }) => id));
    const near = gone.near.find((id) => there.has(id));
    panel.current
      ?.querySelector<HTMLElement>(
        near === undefined
          ? "[data-part=step-title]"
          : `${rowOf(near)} [data-part=act]`,
      )
      ?.focus();
  });
  const note = leftOut ? <LeftOutNote>{leftOut}</LeftOutNote> : null;
  if (!byHand || shapes.length === 0) return note;
  const remove = (id: string) => {
    // A second press while the first is on its way.
    if (pending && leaving.current?.id === id) return;
    const ids = shapes.map((shape) => shape.id);
    const at = ids.indexOf(id);
    leaving.current = {
      id,
      near: [...ids.slice(at + 1), ...ids.slice(0, at).reverse()],
    };
    byHand.onRemove(id);
  };
  const rest = Math.min(PAGE, shapes.length - shown);
  return (
    <section aria-labelledby={heading} className="grid gap-3">
      <div>
        <SectionHead
          id={heading}
          title={say.byHand.title}
          count={shapes.length}
        />
        <ul>
          {shapes.slice(0, shown).map((shape) => (
            <SiteItem
              key={shape.id}
              shape={shape}
              size={
                sizeGiven(shape) ??
                (shape.height === undefined
                  ? undefined
                  : fill(words.edit.add.facts.height, {
                      value: String(shape.height),
                    }))
              }
              missing={byHand.missing?.(shape)}
              words={words}
              onSelect={(id) => onOpen?.(id)}
              onRemove={remove}
            />
          ))}
        </ul>
        {rest > 0 ? (
          <Button
            variant="link"
            onClick={() => {
              setShown(shown + PAGE);
            }}
          >
            {plural(rest, say.groups.rest)}
          </Button>
        ) : null}
      </div>
      {note}
    </section>
  );
}
