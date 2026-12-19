import type {
  color,
  component,
  duration,
  radius,
  size,
  space,
  typography,
} from "@rensaar/tokens";

type Named<T> = Extract<keyof T, string>;
type MapColor = Extract<Named<(typeof color)["light"]>, `color-map-${string}`>;
type MapNumber =
  | Named<typeof component>
  | Named<typeof duration>
  | Named<typeof radius>
  | Named<typeof size>
  | Named<typeof space>
  | Named<typeof typography>;
type MapDash = Extract<Named<typeof component>, `map-dash-${string}`>;

/**
 * The design system's values, as the browser has them on an element now. A
 * name that the tokens don't have is a type error.
 */
export interface MapTokens {
  color: (name: MapColor) => string;
  /** A length in px, a time in ms, or a plain number. */
  number: (name: MapNumber) => number;
  /** Lengths counted in line widths, as MapLibre counts them. */
  dash: (name: MapDash) => number[];
}

/** Read from the page, so the map follows the theme around it. */
export function readMapTokens(element: Element): MapTokens {
  const style = getComputedStyle(element);
  const read = (name: string): string => {
    const value = style.getPropertyValue(`--rw-${name}`).trim();
    if (!value)
      throw new Error(
        `The map needs --rw-${name}: load @rensaar/tokens/tokens.css`,
      );
    return value;
  };
  return {
    color: read,
    number: (name) => Number.parseFloat(read(name)),
    dash: (name) => read(name).split(" ").map(Number),
  };
}
