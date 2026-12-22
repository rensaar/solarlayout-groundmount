"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import type { Map as MapLibre } from "maplibre-gl";
import type { MapPoint } from "./beside-drawing";
import { boundsOf } from "./geometry";
import { type MapDrawAction, MapDrawActions } from "./MapDrawActions";
import type { MapPosition } from "./types";
import type { MapDrawing, useDrawing } from "./use-drawing";

/** Where a drawing's last corner and its centre are on the screen, as the map moves. */
function useBeside(map: MapLibre, corners: readonly MapPosition[] | undefined) {
  const [beside, setBeside] = useState<{
    corner: MapPoint;
    centre: MapPoint;
  }>();
  useLayoutEffect(() => {
    const last = corners?.at(-1);
    const box =
      corners && boundsOf([{ type: "LineString", coordinates: corners }]);
    if (!last || !box) return;
    const look = () => {
      const corner = map.project([last[0], last[1]]);
      const centre = map.project([
        (box[0] + box[2]) / 2,
        (box[1] + box[3]) / 2,
      ]);
      setBeside({
        corner: { x: corner.x, y: corner.y },
        centre: { x: centre.x, y: centre.y },
      });
    };
    look();
    map.on("move", look);
    map.on("resize", look);
    return () => {
      map.off("move", look);
      map.off("resize", look);
    };
  }, [map, corners]);
  return corners?.length ? beside : undefined;
}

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
  map,
  drawing,
  state: { cross, place, finish, removeLast },
}: {
  map: MapLibre;
  drawing: MapDrawing;
  state: Pick<
    ReturnType<typeof useDrawing>,
    "cross" | "place" | "finish" | "removeLast"
  >;
}) {
  const { form, corners, problem = false, words, onStop } = drawing;
  const started = corners.length > 0;
  // Nothing grows from a point, so its button stays where it is.
  const beside = useBeside(
    map,
    cross || form === "point" ? undefined : corners,
  );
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
        beside={beside}
      />
    </>
  );
}
