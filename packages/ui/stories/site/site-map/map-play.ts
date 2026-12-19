import { expect, fireEvent, waitFor, within } from "storybook/test";
import { formatCount } from "../../../src/lib/count";
import { fill, plural } from "../../../src/lib/words";
import { words } from "../../words";

/** The map's name: how many shapes it has, and how many are selected. */
export function nameOf(shapes: number, selected = 0): string {
  const label = plural(shapes, words.map.label);
  return selected === 0
    ? label
    : fill(words.map.label.selected, {
        label,
        selected: formatCount(selected),
      });
}

/** A tool's button. Its name ends with its key: "Zoom in (+)". */
export const named = (name: string) => ({
  name: (found: string) => found === name || found.startsWith(`${name} (`),
});

/**
 * MapLibre is fetched the first time a map is shown, and the browser then
 * builds its drawing programs during the first frames.
 */
export const LOADING = { timeout: 5_000 };

/**
 * What each live region says now. A query by role weighs every element of the
 * page each time it is asked, which a page of shapes makes slow.
 */
export const voices = (root: HTMLElement) =>
  [...root.querySelectorAll('[role="status"]')].map((el) => el.textContent);

/** What a play function reads off a map, once it can be worked. */
export async function readMap(root: HTMLElement) {
  const c = within(root);
  const map = await c.findByRole("application");
  await c.findByRole("button", named(words.map.zoom.in), LOADING);
  const scaleName = new RegExp(
    `^${fill(words.map.scale, { scale: "1 : [\\d,]+" })}$`,
  );
  let scaleButton: HTMLElement | undefined;
  return {
    c,
    map,
    /** Wait until its shapes can be pressed. */
    isDrawn: () =>
      waitFor(() => expect(map).toHaveAttribute("aria-busy", "false"), LOADING),
    /** "1 : 2,500". Phones don't show it. */
    scale: () =>
      (scaleButton ??= c.getByRole("button", { name: scaleName })).textContent,
    says: (text: string) =>
      waitFor(() => expect(voices(root).join(" ")).toContain(text)),
    isNamed: (name: string) =>
      waitFor(() => expect(map).toHaveAccessibleName(name)),
  };
}

/** Press, move and let go on a map, at places given in parts of its size. */
export async function drag(
  map: HTMLElement,
  from: readonly [number, number],
  to: readonly [number, number],
  rest: PointerEventInit = {},
) {
  const box = map.getBoundingClientRect();
  const at = ([x, y]: readonly [number, number]) => ({
    clientX: box.x + box.width * x,
    clientY: box.y + box.height * y,
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    ...rest,
  });
  await fireEvent.pointerDown(map, at(from));
  await fireEvent.pointerMove(map, at(to));
  await fireEvent.pointerUp(map, at(to));
}
