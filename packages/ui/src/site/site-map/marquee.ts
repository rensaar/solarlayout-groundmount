import type { MapPoint } from "../../map-base";

/** The area that a person draws with a drag: where it began, and where it is now. */
export interface Marquee {
  from: MapPoint;
  to: MapPoint;
}

/**
 * The drawn area on the screen. Its sides run north and east, so on a turned
 * map it is turned too: what is drawn is exactly what is asked for.
 */
export function marqueeBox({ from, to }: Marquee, bearing: number) {
  const turn = (bearing * Math.PI) / 180;
  const [x, y] = [to.x - from.x, to.y - from.y];
  const width = Math.abs(x * Math.cos(turn) - y * Math.sin(turn));
  const height = Math.abs(x * Math.sin(turn) + y * Math.cos(turn));
  return {
    left: (from.x + to.x - width) / 2,
    top: (from.y + to.y - height) / 2,
    width,
    height,
    rotate: `${String(-bearing)}deg`,
  };
}
