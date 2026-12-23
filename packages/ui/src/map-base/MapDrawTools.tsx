"use client";

import { useMemo } from "react";
import { type MapDrawAction, MapDrawActions } from "./MapDrawActions";
import type { MapDrawing, useDrawing } from "./use-drawing";

/** The mark at the map's centre that the map moves under. */
function Cross() {
  const arms = "M24 4v14M24 30v14M4 24h14M30 24h14";
  return (
    <svg
      aria-hidden="true"
      data-part="cross"
      viewBox="0 0 48 48"
      fill="none"
      className="pointer-events-none absolute top-1/2 left-1/2 size-12 -translate-1/2"
    >
      <path d={arms} strokeWidth={5} className="stroke-map-casing" />
      <path d={arms} strokeWidth={2.5} className="stroke-map-label" />
    </svg>
  );
}

/**
 * The cross and the buttons of a drawing. There is always a button to stop it.
 * It goes straight into the map's own element.
 */
export function MapDrawTools({
  drawing,
  state: { cross, place, finish, removeLast },
}: {
  drawing: MapDrawing;
  state: Pick<
    ReturnType<typeof useDrawing>,
    "cross" | "place" | "finish" | "removeLast"
  >;
}) {
  const { corners, problem = false, words, onStop } = drawing;
  const started = corners.length > 0;
  const { primary, others } = useMemo(() => {
    const finishing: MapDrawAction[] =
      drawing.finish && words.finish
        ? [
            {
              label: words.finish,
              onClick: finish,
              disabled: problem || drawing.finish === "waits",
            },
          ]
        : [];
    return {
      primary: cross
        ? { label: words.place, onClick: place, disabled: problem }
        : finishing[0],
      others: [
        ...(cross ? finishing : []),
        ...(started && words.removeLast
          ? [{ label: words.removeLast, onClick: removeLast }]
          : []),
        { label: words.stop, onClick: onStop },
      ],
    };
  }, [
    cross,
    started,
    problem,
    drawing.finish,
    words,
    onStop,
    place,
    finish,
    removeLast,
  ]);
  return (
    <>
      {cross ? <Cross /> : null}
      <MapDrawActions
        label={words.label}
        primary={primary}
        others={others}
        repeats={cross}
      />
    </>
  );
}
