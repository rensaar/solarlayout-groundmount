import type { MapTokens } from "./map-tokens";

/** Space kept clear on each side of what the map shows whole, in pixels. */
export interface FitPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Room for what is drawn between the controls on the map, measured as they are
 * now: the legend opens and folds, a notice comes and goes, and a phone's sheet
 * moves. On a narrow map the controls at the bottom are small and in the
 * corners, so it may go under them. Where the controls leave next to
 * nothing, it goes under them all. A selection keeps clear of the zoom column
 * and the Legend button, also on a narrow map, unless that leaves it less than
 * half of the map's height.
 */
export function fitPadding(
  root: Element,
  t: MapTokens,
  narrow: boolean,
  selection = false,
): FitPadding {
  const gap = t.number("space-4");
  const side = narrow ? t.number("space-2") : gap;
  const least = t.number("space-12");
  const box = root.getBoundingClientRect();
  const parts = (name: string) =>
    [...root.querySelectorAll(`[data-chrome="${name}"]`)].map((el) =>
      el.getBoundingClientRect(),
    );
  const clear =
    Math.max(0, ...parts("top").map((el) => el.bottom - box.top)) + side;
  const above = (...names: string[]) =>
    Math.max(0, ...names.flatMap(parts).map((el) => box.bottom - el.top)) + gap;
  const foot =
    narrow && !selection
      ? above("attribution")
      : above("bottom", "attribution");
  const cramped = narrow && box.height - clear - foot < box.height / 2;
  const top = cramped ? side : clear;
  const bottom = cramped ? above("attribution") : foot;
  const legend = narrow ? null : root.querySelector("[data-legend-list]");
  const left = Math.max(side, legend?.getBoundingClientRect().width ?? 0);
  const tall = box.height - top - bottom >= least;
  const wide = box.width - left - side >= least;
  return {
    top: tall ? top : side,
    bottom: tall ? bottom : side,
    left: wide ? left : side,
    right: side,
  };
}
