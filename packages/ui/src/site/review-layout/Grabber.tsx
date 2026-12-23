"use client";

import { type PointerEvent as ReactPointerEvent, useRef } from "react";
import type { ReviewLayoutWords } from "./words";

/** A press that moves less than this is a tap. */
const DRAG = 8;

/** The sheet's handle: drag it to a height, or tap it for the next one up, and from the top back to the one below. */
export function Grabber<Stop extends string>({
  stops,
  shares,
  stop,
  onStop,
  body,
  words,
}: {
  /** The sheet's heights, lowest first. */
  stops: readonly [Stop, ...Stop[]];
  /** How much of the page's height the sheet takes at each, to let go at the nearest. */
  shares: Record<Stop, number>;
  stop: Stop;
  onStop: (stop: Stop) => void;
  body: { current: HTMLDivElement | null };
  words: ReviewLayoutWords["sheet"];
}) {
  const from = useRef<number>(undefined);
  const dragged = useRef(false);
  const move = (event: ReactPointerEvent) => {
    if (from.current === undefined || !body.current) return;
    if (Math.abs(event.clientY - from.current) < DRAG && !dragged.current)
      return;
    dragged.current = true;
    const box = body.current.getBoundingClientRect();
    const share = (box.bottom - event.clientY) / box.height;
    const nearest = stops.reduce((best, next) =>
      Math.abs(shares[next] - share) < Math.abs(shares[best] - share)
        ? next
        : best,
    );
    if (nearest !== stop) onStop(nearest);
  };
  const end = () => {
    from.current = undefined;
  };
  const at = stops.indexOf(stop);
  const top = at === stops.length - 1;
  return (
    <button
      type="button"
      aria-label={top ? words.shorter : words.taller}
      onPointerDown={(event) => {
        from.current = event.clientY;
        dragged.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(event) => {
        // The click that ends a drag has done its work already.
        const ended = dragged.current && event.detail > 0;
        dragged.current = false;
        if (ended) return;
        onStop(stops[top ? at - 1 : at + 1] ?? stop);
      }}
      className="relative flex shrink-0 cursor-pointer touch-none justify-center pt-2 pb-1 touch-area-y focus-visible:focus-inside @tablet/review:hidden"
    >
      <span className="h-1 w-control-md rounded-full bg-rule-strong" />
    </button>
  );
}
