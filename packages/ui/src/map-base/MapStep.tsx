"use client";

import type { Map as MapLibre } from "maplibre-gl";
import {
  MapMessage,
  type MapMessageAction,
  type MapMessageProps,
} from "./MapNotices";
import type { MapPosition } from "./types";
import type { MapDrawing, useDrawing } from "./use-drawing";

/** What a page has to say over the map. While something is drawn, the buttons are the drawing's. */
export interface MapStepMessage extends Pick<
  MapMessageProps,
  "text" | "icon" | "busy" | "actions" | "close" | "problem"
> {
  /** The same for someone who draws with the cross at the map's centre, by touch or with keys. */
  textAtCross?: string;
  /** While the pointer is on an area's first corner, which finishes it. */
  textOnFirst?: string;
}

type Drawing = Pick<
  ReturnType<typeof useDrawing>,
  "cross" | "closing" | "place" | "finish" | "removeLast"
>;

/** The buttons of a drawing, the main one first. The way out is the last, and always there. With the cross the main one places. */
function actionsOf(
  { corners, problem = false, finish: ready, words, onStop }: MapDrawing,
  { cross, place, finish, removeLast }: Drawing,
): MapMessageAction[] {
  return [
    ...(cross
      ? [
          {
            label: words.place,
            onClick: place,
            primary: true,
            disabled: problem,
          },
        ]
      : []),
    ...(ready && words.finish
      ? [
          {
            label: words.finish,
            onClick: finish,
            primary: !cross,
            disabled: problem || ready === "waits",
          },
        ]
      : []),
    ...(corners.length > 0 && words.removeLast
      ? [{ label: words.removeLast, onClick: removeLast }]
      : []),
    { label: words.cancel, onClick: onStop },
  ];
}

/** The page's message, with the buttons and the words for the way of drawing in use. */
export function MapStep({
  message: { textAtCross, textOnFirst, ...message },
  drawing,
  state,
  docked,
  beside,
  map,
  clearOf,
  onClosed,
}: {
  message: MapStepMessage;
  drawing?: MapDrawing;
  state: Drawing;
  /** On a narrow map the message for a tool that the person works with is at its foot. */
  docked: boolean;
  /** The map has little height, so the message is beside the buttons at its top. */
  beside: boolean;
  map: MapLibre | null;
  /** What the message may not cover. */
  clearOf: readonly MapPosition[];
  /** The message was closed, and its button went with it. */
  onClosed: () => void;
}) {
  const { close, text } = message;
  if (!drawing)
    return (
      <MapMessage
        {...message}
        docked={docked}
        beside={beside}
        map={map}
        clearOf={clearOf}
        close={
          close && {
            ...close,
            onClose: () => {
              close.onClose();
              onClosed();
            },
          }
        }
      />
    );
  const { cross, closing } = state;
  return (
    <MapMessage
      {...message}
      map={map}
      clearOf={clearOf}
      text={(cross ? textAtCross : closing ? textOnFirst : undefined) ?? text}
      // Nothing stops what is on its way. Until the map is here there is nothing to draw on.
      actions={
        message.busy
          ? undefined
          : map
            ? actionsOf(drawing, state)
            : [{ label: drawing.words.cancel, onClick: drawing.onStop }]
      }
      repeats={cross && !message.busy}
      docked={docked}
      beside={beside}
    />
  );
}
