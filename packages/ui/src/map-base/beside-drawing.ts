import type { FitPadding } from "./fit-padding";

/** A place on the map's surface, in pixels from its top left. */
export interface MapPoint {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

const SIDES = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * Where the buttons of a drawing go: beside its last corner, `gap` away, on
 * the side that leads away from its centre, or on the next best side where
 * they fit. They stay inside the map less its padding, also when the corner
 * is out of view.
 */
export function besideDrawing({
  corner,
  centre,
  buttons,
  map,
  padding,
  gap,
}: {
  corner: MapPoint;
  centre: MapPoint;
  buttons: Size;
  map: Size;
  padding: FitPadding;
  gap: number;
}): { left: number; top: number } {
  const away = { x: corner.x - centre.x, y: corner.y - centre.y };
  const inside = (value: number, from: number, to: number) =>
    Math.max(from, Math.min(value, to));
  const places = SIDES.map((side) => ({
    side,
    lead: side.x * away.x + side.y * away.y,
  }))
    .sort((a, b) => b.lead - a.lead)
    .map(({ side }) => ({
      left: inside(
        corner.x + side.x * gap + ((side.x - 1) * buttons.width) / 2,
        padding.left,
        map.width - padding.right - buttons.width,
      ),
      top: inside(
        corner.y + side.y * gap + ((side.y - 1) * buttons.height) / 2,
        padding.top,
        map.height - padding.bottom - buttons.height,
      ),
    }));
  /** How far the buttons are from the corner, once they are inside the map. */
  const distance = ({ left, top }: { left: number; top: number }) =>
    Math.max(
      left - corner.x,
      corner.x - left - buttons.width,
      top - corner.y,
      corner.y - top - buttons.height,
    );
  // A corner is rarely on a whole pixel, and decimals don't add up exactly.
  return places.find((place) => distance(place) > gap - 0.5) ?? places[0]!;
}
