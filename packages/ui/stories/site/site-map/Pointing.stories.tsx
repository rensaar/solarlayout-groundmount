import { createRef, useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  mocked,
  userEvent,
  waitFor,
} from "storybook/test";
import { Button } from "@rensaar/ui";
import {
  SiteMap,
  type SiteMapChoosing,
  type SiteMapHandle,
  type SiteMapProps,
  type SiteShape,
} from "../../../src/site/site-map";
import preview from "../../../.storybook/preview";
import { words } from "../../words";
import { Example } from "./map-example";
import { drag, nameOf, readMap } from "./map-play";
import { area, CANAL, PLOT_2, POWER_LINE, SITE } from "./site-demo";

const choosing = {
  isOn: false,
  onChange: fn(),
  onChoose: fn(),
  onSweep: fn<SiteMapChoosing["onSweep"]>(),
};

/** What a mouse, a finger and the keys do on the map, and what a page can ask of it. */
const meta = preview.meta({
  title: "Site/Site map/Pointing",
  component: SiteMap,
  args: {
    words,
    shapes: SITE,
    selectedIds: [],
    onSelectedIdsChange: fn(),
    className: "h-dvh",
  },
  render: (args) => <Example {...args} />,
});

/** Where MapLibre itself listens, inside the map. */
const canvasOf = (map: HTMLElement) => {
  const canvas = map.querySelector("canvas");
  if (!canvas) throw new Error("The map has no canvas.");
  return canvas;
};

/** A place on the map, given in parts of its size. */
const placeOn = (map: HTMLElement, x: number, y: number) => {
  const box = map.getBoundingClientRect();
  return {
    clientX: box.x + box.width * x,
    clientY: box.y + box.height * y,
  };
};

/** The middle of the map, where a plot has a building in it. */
const YARD: SiteShape = {
  id: "yard",
  name: "Yard",
  folder: ["Boundaries"],
  use: "plot",
  geometry: area([
    [0, 0],
    [400, 0],
    [400, 300],
    [0, 300],
  ]),
};
const SHED: SiteShape = {
  id: "shed",
  name: "Shed",
  folder: ["Obstacles"],
  use: "obstacle",
  obstacleType: "building",
  statuses: ["to-check"],
  hint: "Its height is not known.",
  geometry: area([
    [100, 80],
    [300, 80],
    [300, 280],
    [100, 280],
  ]),
};

/** A click that trembles is a click. A drag that moves the map selects nothing. A click beside every shape takes the selection away. */
export const WhatAClickIs = meta.story({
  args: { shapes: [YARD, SHED] },
  play: async ({ args, canvasElement }) => {
    const { map, isNamed, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const { calls } = mocked(args.onSelectedIdsChange ?? fn()).mock;
    await drag(map, [0.5, 0.5], [0.6, 0.6]);
    await expect(calls).toHaveLength(0);
    const { width } = map.getBoundingClientRect();
    await drag(map, [0.5, 0.5], [0.5 + 2 / width, 0.5]);
    // The page hears what else is there.
    await expect(calls).toEqual([[[SHED.id], [YARD.id]]]);
    await isNamed(nameOf(2, 1));
    await drag(map, [0.01, 0.5], [0.01, 0.5]);
    await isNamed(nameOf(2));
  },
});

/** The mark of what needs a look says what it is about while the pointer is on its shape. */
export const WhatTheMarkMeans = meta.story({
  args: { shapes: [YARD, SHED] },
  play: async ({ canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const mark = () => map.querySelector('[data-part="mark"]');
    const pointAt = (x: number, y: number) =>
      fireEvent.pointerMove(map, {
        ...placeOn(map, x, y),
        pointerType: "mouse",
      });
    await pointAt(0.5, 0.5);
    await waitFor(() => expect(mark()).toBeVisible());
    await pointAt(0.01, 0.5);
    await waitFor(() => expect(mark()).toBeNull());
    await pointAt(0.5, 0.5);
    await waitFor(() => expect(mark()).toBeVisible());
    // React hears of leaving from this event.
    await fireEvent.pointerOut(map, { relatedTarget: document.body });
    await waitFor(() => expect(mark()).toBeNull());
  },
});

/** Escape, a second finger or an interruption takes back the area being drawn, and the next one counts. */
export const StoppingAnArea = meta.story({
  args: { choosing },
  play: async ({ canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    map.focus();
    await userEvent.keyboard("s");
    const finger = { pointerId: 1, pointerType: "touch", button: 0 };
    const box = () => map.querySelector("[data-marquee]");
    for (const stop of [
      () => userEvent.keyboard("{Escape}"),
      () =>
        fireEvent.pointerDown(map, {
          ...finger,
          ...placeOn(map, 0.6, 0.2),
          pointerId: 2,
        }),
      () => fireEvent.pointerCancel(map, finger),
    ]) {
      await fireEvent.pointerDown(map, {
        ...finger,
        ...placeOn(map, 0.2, 0.2),
      });
      const to = placeOn(map, 0.7, 0.7);
      await fireEvent.pointerMove(map, { ...finger, ...to });
      await waitFor(() => expect(box()).toBeVisible());
      await stop();
      await waitFor(() => expect(box()).toBeNull());
      await fireEvent.pointerUp(map, { ...finger, ...to });
      await fireEvent.pointerUp(map, { ...finger, ...to, pointerId: 2 });
    }
    await expect(choosing.onSweep).not.toHaveBeenCalled();
    await expect(choosing.onChoose).not.toHaveBeenCalled();
    // Escape took back the area only: the tool is still on.
    await drag(map, [0.2, 0.2], [0.7, 0.7]);
    await expect(choosing.onSweep).toHaveBeenCalledOnce();
  },
});

/** A drag and a double-click move the map, but not with the tool that chooses. */
export const WhenTheMapMoves = meta.story({
  args: { choosing },
  play: async ({ canvasElement }) => {
    const { map, scale, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const canvas = canvasOf(map);
    /** The land in the same box of the screen, which says where the map is. */
    const west = async () => {
      await drag(map, [0.2, 0.2], [0.7, 0.7], { shiftKey: true });
      return choosing.onSweep.mock.lastCall?.[0].west ?? 0;
    };
    const pull = () =>
      userEvent.pointer([
        {
          target: canvas,
          coords: placeOn(map, 0.6, 0.6),
          keys: "[MouseLeft>]",
        },
        { target: canvas, coords: placeOn(map, 0.5, 0.6) },
        { target: canvas, coords: placeOn(map, 0.4, 0.6) },
        {
          target: canvas,
          coords: placeOn(map, 0.4, 0.6),
          keys: "[/MouseLeft]",
        },
      ]);
    const doubleClick = () =>
      fireEvent.dblClick(canvas, placeOn(map, 0.5, 0.5));

    map.focus();
    await userEvent.keyboard("s");
    const before = await west();
    const far = scale();
    await pull();
    await doubleClick();
    await expect(await west()).toBeCloseTo(before, 9);
    await expect(scale()).toBe(far);

    await userEvent.keyboard("h");
    await pull();
    await waitFor(async () => expect(await west()).toBeGreaterThan(before));
    await doubleClick();
    await waitFor(() => expect(scale()).not.toBe(far));
  },
});

/** Z shows what is selected, and nothing else. A key with Ctrl or Cmd is the browser's. */
export const ShowingTheSelectionWithKeys = meta.story({
  args: { selectedIds: [PLOT_2.id] },
  play: async ({ canvasElement }) => {
    const { map, scale, isNamed, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const whole = scale();
    map.focus();
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Meta>}{+}{/Meta}");
    await expect(scale()).toBe(whole);
    await userEvent.keyboard("z");
    await waitFor(() => expect(scale()).not.toBe(whole));
    await userEvent.keyboard("f");
    await waitFor(() => expect(scale()).toBe(whole));
    await userEvent.keyboard("{Escape}");
    await isNamed(nameOf(SITE.length));
    await userEvent.keyboard("z");
    await expect(scale()).toBe(whole);
  },
});

/** The keys that go from shape to shape pass by those that the map does not show. */
export const PassingByWhatIsHidden = meta.story({
  args: {
    shapes: [{ ...YARD, use: "left-out" }, CANAL],
    layers: { ground: "plain", labels: true, preview: false, leftOut: false },
  },
  play: async ({ canvasElement }) => {
    const { c, map, says, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    map.focus();
    await userEvent.keyboard("]");
    await says(CANAL.name);
    await userEvent.keyboard("]");
    await expect(
      c.getAllByRole("status").some((el) => el.textContent.includes(YARD.name)),
    ).toBe(false);
  },
});

/** The time in which the map would have moved: it draws once a frame. */
const drawnAgain = async () => {
  for (let frame = 0; frame < 5; frame++)
    await new Promise(requestAnimationFrame);
};

const handle = createRef<SiteMapHandle>();

/** A page can start on some shapes, fly to others and go back to the whole site. It shows a shape only when that is out of view. */
export const WhatAPageCanAsk = meta.story({
  args: { startAt: [PLOT_2.id], mapRef: handle },
  play: async ({ canvasElement }) => {
    const { map, scale, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const page = handle.current;
    if (!page) throw new Error("The map gave no handle.");
    const close = scale();
    page.fit();
    await waitFor(() => expect(scale()).not.toBe(close));
    const whole = scale();
    page.show(PLOT_2.id);
    await drawnAgain();
    await expect(scale()).toBe(whole);
    page.zoomTo([PLOT_2.id]);
    await waitFor(() => expect(scale()).toBe(close));
    // The power line is longer than what is in view.
    page.show(POWER_LINE.id);
    await waitFor(() => expect(scale()).not.toBe(close));
    page.focus();
    await expect(map).toHaveFocus();
  },
});

/** A page that selects a shape and says what it did, in 1 go. */
function Marking(props: SiteMapProps) {
  const [done, setDone] = useState(false);
  return (
    <>
      <Button onClick={() => setDone(true)}>{words.edit.title}</Button>
      <SiteMap
        {...props}
        selectedIds={done ? [PLOT_2.id] : []}
        announcement={done ? props.announcement : undefined}
      />
    </>
  );
}

/** What a page has to say about an act is said in place of what is selected, as it says more. */
export const WhatThePageSays = meta.story({
  args: { announcement: "1 shape marked." },
  render: (args) => <Marking {...args} />,
  play: async ({ canvasElement }) => {
    const { c, says, isNamed } = await readMap(canvasElement);
    await userEvent.click(c.getByRole("button", { name: words.edit.title }));
    await isNamed(nameOf(SITE.length, 1));
    await says("1 shape marked.");
  },
});
