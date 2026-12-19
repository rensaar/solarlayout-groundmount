import {
  expect,
  fn,
  mocked,
  spyOn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";
import { space } from "@rensaar/tokens";
import { boundsOf } from "../../../src/map-base/geometry";
import {
  MapSwatch,
  SiteMap,
  type SiteMapProps,
} from "../../../src/site/site-map";
import { words } from "../../words";
import preview from "../../../.storybook/preview";
import { atMobile } from "../../viewports";
import { formatCount } from "../../../src/lib/count";
import { fill } from "../../../src/lib/words";
import { drag, LOADING, named, nameOf, readMap, voices } from "./map-play";
import { Example } from "./map-example";
import { manyShapes } from "./map-states";
import { area, line, SITE } from "./site-demo";

/** Made up: the app passes its supplier's own. */
const CREDIT = "Powered by a supplier · Sample credit";

const TILES = (import.meta.env as Record<string, string | undefined>)
  .STORYBOOK_MAP_TILES;

const meta = preview.meta({
  title: "Site/Site map",
  component: SiteMap,
  subcomponents: { MapSwatch },
  args: {
    words,
    shapes: SITE,
    selectedIds: [],
    onSelectedIdsChange: () => undefined,
    className: "h-dvh",
  },
  render: (args) => <Example {...args} />,
  // Nothing is worth checking before the map has drawn.
  play: async ({ canvasElement }) => {
    await readMap(canvasElement);
  },
});

/** Each area the map gave, and what it was for. */
const sweptOf = (onSweep: SiteMapProps["onSweep"]) =>
  onSweep ? mocked(onSweep).mock.calls : [];

/** The approved Map card, on the plain ground. */
export const Card = meta.story({ args: { selectedIds: ["plot-2"] } });

const { map: say, legend } = words;

const MANY = manyShapes();
/** 15,672 shapes: far out, the ones not marked yet are a quiet texture. */
export const Overview = meta.story({
  globals: atMobile,
  args: { shapes: MANY },
  play: async ({ canvasElement }) => {
    const { c, isNamed } = await readMap(canvasElement);
    await isNamed(nameOf(MANY.length));
    const all = formatCount(MANY.length);
    const count = await c.findByText(
      fill(say.inViewFar, {
        inView: fill(say.inView, { shown: all, total: all }),
      }),
    );
    // It leaves the zoom its room, where there is least of it.
    const zoom = c.getByRole("group", { name: say.zoom.label });
    await expect(count.getBoundingClientRect().right).toBeLessThan(
      zoom.getBoundingClientRect().left,
    );
  },
});

/** The arrow keys move the map. */
export const MovingWithKeys = meta.story({
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    map.focus();

    // The legend counts what is in view.
    const inView = () =>
      c.queryByText(legend.title)?.parentElement?.textContent;
    const whole = inView();
    // A press moves the map a quarter of its size. Sent at once, as a held key
    // is, they don't each wait for the map to draw.
    const user = userEvent.setup({ delay: null });
    const far = 4;
    for (const [there, back] of [
      ["{ArrowLeft}", "{ArrowRight}"],
      ["{ArrowDown}", "{ArrowUp}"],
    ] as const) {
      await user.keyboard(there.repeat(far));
      await waitFor(() => expect(inView()).toBeUndefined());
      await user.keyboard(back.repeat(far));
      await waitFor(() => expect(inView()).toBe(whole));
    }
  },
});

/** + and − zoom the map, and F fits the whole site again. */
export const ZoomingWithKeys = meta.story({
  play: async ({ canvasElement }) => {
    const { map, scale, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const start = scale();
    map.focus();
    await userEvent.keyboard("{+}{+}{+}");
    await waitFor(() => expect(scale()).toBe("1 : 500"), LOADING);
    await userEvent.keyboard("{-}");
    await waitFor(() => expect(scale()).toBe("1 : 1,000"));
    await userEvent.keyboard("f");
    await waitFor(() => expect(scale()).toBe(start));
  },
});

/** The keys that choose shapes, and what the map says after each. */
export const SelectingWithKeys = meta.story({
  play: async ({ canvasElement }) => {
    const { c, map, says, isNamed, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const tool = (name: string) => c.getByRole("button", named(name));
    map.focus();

    // From the middle outwards.
    await userEvent.keyboard("]");
    await says("BP-03");
    await userEvent.keyboard("]");
    await says("Plot 3");
    await userEvent.keyboard("{Enter}");
    await isNamed(nameOf(SITE.length, 1));
    await userEvent.keyboard("[[");
    await says("BP-03");

    // Escape undoes one thing at a time: the tool, the step, the selection.
    await userEvent.keyboard("s");
    await waitFor(() =>
      expect(tool(say.tools.select)).toHaveAttribute("aria-pressed", "true"),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(tool(say.tools.pan)).toHaveAttribute("aria-pressed", "true"),
    );
    await userEvent.keyboard("{Escape}");
    await isNamed(nameOf(SITE.length, 1));
    await userEvent.keyboard("{Escape}");
    await isNamed(nameOf(SITE.length));
    await says(say.say.none);
  },
});

/** P, O and L mark the selected shapes. */
export const MarkingWithKeys = meta.story({
  args: { selectedIds: ["plot-3"], onMark: fn() },
  play: async ({ canvasElement, args }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    map.focus();
    await userEvent.keyboard("p");
    await userEvent.keyboard("o");
    await userEvent.keyboard("l");
    await expect(args.onMark).toHaveBeenNthCalledWith(1, "plot");
    await expect(args.onMark).toHaveBeenNthCalledWith(2, "obstacle");
    await expect(args.onMark).toHaveBeenNthCalledWith(3, "left-out");
  },
});

/** Fit keeps every shape clear of what lies above and below it. */
export const FitClearOfTheControls = meta.story({
  args: {
    tool: "select",
    onSweep: fn(),
    // Taller than wide, so that it fills the map from top to bottom.
    shapes: SITE.filter((shape) => /^(Polygon|BP-0[45])/.test(shape.name)),
  },
  play: async ({ args, canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const box = map.getBoundingClientRect();
    const part = (y: number) => (y - box.top) / box.height;
    const top = part(
      c.getByRole("button", { name: say.layers.title }).getBoundingClientRect()
        .bottom,
    );
    const bottom = part(c.getByText(legend.title).getBoundingClientRect().top);
    map.focus();
    await userEvent.keyboard("f");
    const [west, south, east, north] =
      boundsOf(args.shapes.map((shape) => shape.geometry)) ?? [];
    if (west === undefined) throw new Error("There is nothing to fit.");
    // What is between the controls holds every shape, once the map is there.
    await waitFor(async () => {
      await drag(map, [0, top], [1, bottom]);
      const [area] = sweptOf(args.onSweep).at(-1) ?? [];
      await expect(area?.west).toBeLessThan(west);
      await expect(area?.south).toBeLessThan(south ?? NaN);
      await expect(area?.east).toBeGreaterThan(east ?? NaN);
      await expect(area?.north).toBeGreaterThan(north ?? NaN);
    });
  },
});

/** Suggested outlines being chosen are drawn over the shapes, with their names. */
export const WithOutlines = meta.story({
  tags: ["!test"],
  args: {
    outlines: [
      {
        geometry: area([
          [-40, -40],
          [420, -40],
          [420, 420],
          [-40, 420],
        ]),
        label: "Outline 1",
      },
    ],
  },
});

/** Dragging with Select area gives the page the area: which shapes it selects is the page's to find. Shift adds, Alt removes. */
export const SelectArea = meta.story({
  args: { tool: "select", onSweep: fn() },
  play: async ({ args, canvasElement }) => {
    const { map, isNamed, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await drag(map, [0.9, 0.9], [0.1, 0.1]);
    await drag(map, [0.5, 0.1], [0.9, 0.9], { shiftKey: true });
    await drag(map, [0.5, 0.1], [0.9, 0.9], { altKey: true });
    const calls = sweptOf(args.onSweep);
    await expect(calls.map(([, how]) => how)).toEqual([
      "only",
      "add",
      "remove",
    ]);
    const [whole, half] = calls.map(([area]) => area);
    if (!whole || !half) throw new Error("No area was given.");
    await expect(whole.west).toBeLessThan(half.west);
    await expect(half.west).toBeLessThan(half.east);
    await expect(whole.south).toBeLessThan(whole.north);
    await expect(whole.east).toBeCloseTo(half.east);
    await isNamed(nameOf(SITE.length));
  },
});

/** The area says whether the map shows the shapes left out, so that a hidden shape is never selected. */
export const SelectAreaWithLeftOutHidden = meta.story({
  args: {
    tool: "select",
    onSweep: fn(),
    layers: { ground: "plain", labels: true, preview: false, leftOut: false },
  },
  play: async ({ args, canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await drag(map, [0.9, 0.9], [0.1, 0.1]);
    const [area] = sweptOf(args.onSweep).at(-1) ?? [];
    await expect(area?.leftOut).toBe(false);
  },
});

/** The Map layers menu, open below its button's chrome. With no imagery set up, it says so. */
export const LayersMenu = meta.story({
  args: {
    buildable: {
      areas: [
        area([
          [500, 84],
          [694, 100],
          [686, 236],
          [506, 244],
        ]),
      ],
      total: "0.40 ha",
    },
  },
  play: async ({ canvasElement }) => {
    const { c } = await readMap(canvasElement);
    const button = c.getByRole("button", { name: say.layers.title });
    await userEvent.click(button);
    const sheet = await within(document.body).findByRole("menu");
    const menu = within(sheet);
    // Its chrome is as high as the tools bar on the same row, and the menu
    // hangs from the chrome, not from the button inside it.
    const tools = c
      .getByRole("toolbar", { name: say.tools.label })
      .getBoundingClientRect();
    const chrome = button.parentElement?.getBoundingClientRect();
    await expect(chrome?.top).toBe(tools.top);
    await expect(chrome?.bottom).toBe(tools.bottom);
    await expect(sheet.getBoundingClientRect().top).toBeCloseTo(
      tools.bottom + Number.parseFloat(space["space-2"]),
      0,
    );
    await expect(sheet.getBoundingClientRect().right).toBeCloseTo(
      chrome?.right ?? 0,
      0,
    );
    await expect(
      menu.getByRole("menuitemradio", {
        name: new RegExp(`^${say.layers.imagery}`),
      }),
    ).toHaveAttribute("aria-disabled", "true");
    // The menu stays open, so several can be changed in one go.
    await userEvent.click(
      menu.getByRole("menuitemcheckbox", { name: say.layers.leftOut }),
    );
    await waitFor(() =>
      expect(c.queryByText(legend.use["left-out"])).toBeNull(),
    );
    await userEvent.click(
      menu.getByRole("menuitemcheckbox", { name: say.layers.preview }),
    );
    await waitFor(() => expect(c.getByText("0.40 ha")).toBeVisible());
  },
});

/** On a narrow map the legend folds, and a finger on a shape starts selecting. */
export const Phone = meta.story({
  globals: atMobile,
  args: { bar: <span>Bulk bar</span> },
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await expect(c.getByRole("button", { name: legend.title })).toBeVisible();
    // With north up, a narrow map has no compass.
    await expect(c.getByLabelText(say.north.up)).not.toBeVisible();
    // No room for the scale's button: the zoom stands up, and people pinch.
    await expect(c.queryByRole("button", { name: /1 : / })).toBeNull();
    await isDrawn();
    const box = map.getBoundingClientRect();
    const at = {
      clientX: box.x + box.width / 2,
      clientY: box.y + box.height / 2,
      pointerId: 1,
      pointerType: "touch",
      button: 0,
    };
    map.dispatchEvent(
      new PointerEvent("pointerdown", { ...at, bubbles: true }),
    );
    await waitFor(() => expect(c.getByText("Bulk bar")).toBeVisible());
    await expect(map.ariaLabel).toBe(nameOf(SITE.length, 1));
    map.dispatchEvent(new PointerEvent("pointerup", { ...at, bubbles: true }));
  },
});

/** Choosing the shape that replaces another. */
export const Picking = meta.story({
  args: {
    pick: {
      prompt: "Choose the shape that replaces Plot 2",
      current: {
        geometry: area([
          [490, 76],
          [720, 92],
          [712, 262],
          [496, 268],
        ]),
        label: "Plot 2 now",
      },
      tagOf: (shape) => `${shape.name} · 91%`,
      canPick: (shape) => shape.id !== "plot-2",
      onPick: fn(),
      onCancel: fn(),
    },
  },
  play: async ({ canvasElement, args }) => {
    const { c, map } = await readMap(canvasElement);
    // The keys go from the middle of the map outwards, so the order follows
    // the fit: step until the shape is reached.
    const said = (tag: string) =>
      voices(canvasElement).some((voice) => voice.includes(tag));
    const stepTo = async (tag: string) => {
      for (let i = 0; i < 5 && !said(tag); i += 1)
        await userEvent.keyboard("]");
      await expect(said(tag)).toBe(true);
    };
    map.focus();
    await stepTo("Plot 3 · 91%");
    await userEvent.keyboard("{Enter}");
    await expect(args.pick?.onPick).toHaveBeenLastCalledWith("plot-3");
    // The shape being replaced can't replace itself.
    await stepTo("Plot 2 · 91%");
    await userEvent.keyboard("{Enter}");
    await expect(args.pick?.onPick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(c.getByRole("button", { name: say.pickCancel }));
    await expect(args.pick?.onCancel).toHaveBeenCalledTimes(2);
  },
});

/** Imagery that can't be read: the plain ground, a word about it, and a way to try again. */
export const ImageryNotLoaded = meta.story({
  // The map story with the most controls on show, so it also runs in dark.
  tags: ["in-dark"],
  // An empty file in place of a tile: it fails by itself, without a network.
  args: { imagery: { tiles: "data:,{z}{y}{x}", attribution: CREDIT } },
  play: async ({ canvasElement }) => {
    const { c } = await readMap(canvasElement);
    const again = await c.findByRole(
      "button",
      { name: say.imagery.retry },
      LOADING,
    );
    await expect(c.getByText(CREDIT)).toBeVisible();
    await userEvent.click(again);
    await waitFor(() => expect(again).not.toBeInTheDocument());
    // It fails again, and is put away. The focus stays on the map.
    await userEvent.click(
      await c.findByRole("button", { name: say.imagery.dismiss }, LOADING),
    );
    await expect(
      c.queryByRole("button", { name: say.imagery.retry }),
    ).toBeNull();
    await expect(c.getByRole("application")).toHaveFocus();
  },
});

/** A browser that can't draw it: no controls that do nothing, and a way on. */
export const NoMap = meta.story({
  args: { imagery: { tiles: "data:,{z}{y}{x}", attribution: CREDIT } },
  beforeEach: () => {
    const context = spyOn(HTMLCanvasElement.prototype, "getContext");
    context.mockReturnValue(null);
    return () => {
      context.mockRestore();
    };
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      await c.findByText(say.noMap.title, {}, LOADING),
    ).toBeVisible();
    await expect(c.queryByRole("application")).toBeNull();
    await expect(c.queryByRole("button")).toBeNull();
    await expect(c.queryByText(CREDIT)).toBeNull();
  },
});

/**
 * Over imagery, on your own machine only: start Storybook with the address of
 * a tile, key included, in `STORYBOOK_MAP_TILES`. Never write it in a file,
 * and never build a Storybook that others can open with it set. Without it
 * the map is the plain ground and there is no attribution.
 */
export const OverImagery = meta.story({
  args: {
    selectedIds: ["plot-2"],
    imagery: TILES ? { tiles: TILES, attribution: CREDIT } : undefined,
  },
  play: async ({ canvasElement }) => {
    const { c } = await readMap(canvasElement);
    await expect(c.queryAllByText(CREDIT)).toHaveLength(TILES ? 1 : 0);
  },
});

/**
 * A 230 m line across a plot with a pump house inside it: the line's name
 * shows once, on its tag, and the plot's name keeps off the pump house. What
 * the map draws is checked with screenshots.
 */
export const LineOverAPlot = meta.story({
  args: {
    selectedIds: ["line"],
    shapes: [
      {
        id: "plot",
        name: "Plot 7",
        folder: ["Boundaries"],
        use: "plot",
        geometry: area([
          [0, 0],
          [400, 0],
          [400, 300],
          [0, 300],
        ]),
      },
      {
        id: "pump",
        name: "Pump house",
        folder: ["Obstacles"],
        use: "obstacle",
        obstacleType: "building",
        statuses: ["to-check"],
        geometry: area([
          [185, 135],
          [215, 135],
          [215, 165],
          [185, 165],
        ]),
      },
      {
        id: "line",
        name: "33 kV line",
        folder: ["Obstacles"],
        use: "obstacle",
        obstacleType: "transmission-line",
        statuses: ["to-check"],
        geometry: line([-20, 50], [270, 243]),
      },
    ],
  },
});
