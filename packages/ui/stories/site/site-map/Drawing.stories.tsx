import { type ComponentProps, useCallback, useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  expect,
  fireEvent,
  fn,
  mocked,
  userEvent,
  waitFor,
  within,
} from "storybook/test";
import { Button } from "@rensaar/ui";
import { fill } from "../../../src/lib/words";
import type { MapPosition } from "../../../src/map-base";
import {
  SiteMap,
  type SiteMapDrawing,
  type SiteMapProps,
} from "../../../src/site/site-map";
import preview from "../../../.storybook/preview";
import { atMobile, atSidewaysTablet } from "../../viewports";
import { words } from "../../words";
import { drag, LOADING, named, readMap } from "./map-play";
import { at, PLOT_2, SITE } from "./site-demo";

const { cancel, draw, hideMessage } = words.edit;
const { noun } = draw;

const AREA: SiteMapDrawing["words"] = {
  cancel,
  place: draw.area.place,
  finish: draw.area.finish,
  removeLast: draw.area.removeLast,
};
const TREE = { cancel, place: fill(draw.point.place, { noun: noun.tree }) };

/**
 * A page that keeps the corners. What can be finished is the API's to say, so
 * this only stands for its answer: yes, from `finishFrom` corners.
 */
function Page({
  drawing,
  finishFrom = 3,
  ...props
}: SiteMapProps & { drawing: SiteMapDrawing; finishFrom?: number }) {
  const [corners, setCorners] = useState(drawing.corners);
  const { onCornersChange, problem } = drawing;
  const change = useCallback(
    (next: MapPosition[]) => {
      setCorners(next);
      onCornersChange(next);
    },
    [onCornersChange],
  );
  const now = useMemo(
    (): SiteMapDrawing => ({
      ...drawing,
      corners,
      onCornersChange: change,
      finish:
        corners.length < finishFrom ? undefined : problem ? "waits" : "ready",
    }),
    [drawing, corners, change, finishFrom, problem],
  );
  return <SiteMap {...props} drawing={now} />;
}

const drawing: SiteMapDrawing = {
  form: "area",
  obstacleType: "water-body",
  corners: [at(120, 330), at(330, 300), at(360, 420)],
  onCornersChange: fn(),
  onFinish: fn(),
  onStop: fn(),
  words: AREA,
};

const message = (text: string, problem = false) => ({
  text,
  problem,
  icon: Info,
});

/** Drawing an obstacle on the site's map. */
const meta = preview.meta({
  title: "Site/Site map/Drawing",
  component: Page,
  args: {
    words,
    shapes: SITE,
    selectedIds: [],
    onSelectedIdsChange: fn(),
    className: "h-dvh",
    drawing,
    message: {
      ...message(draw.area.nextOrFinish),
      textAtCross: draw.area.nextAtCross,
      textOnFirst: fill(draw.area.onFirst, { noun: noun["water-body"] }),
    },
  },
  render: (args) => <Page {...args} />,
});

const cornersOf = () =>
  mocked(drawing.onCornersChange).mock.lastCall?.[0] ?? [];

/** Press and let go at a place given in parts of the map's size. */
const click = (map: HTMLElement, x: number, y: number) =>
  drag(map, [x, y], [x, y]);

/** 2 quick clicks on a plot, as a browser counts them. */
const doubleClick = async (map: HTMLElement) => {
  const box = map.getBoundingClientRect();
  const coords = {
    clientX: box.x + box.width * 0.4,
    clientY: box.y + box.height * 0.5,
  };
  await userEvent.pointer([
    { target: map, coords, keys: "[MouseLeft]" },
    { target: map, coords, keys: "[MouseLeft]" },
  ]);
};

const placeOf = (el: HTMLElement) => {
  const { x, y } = el.getBoundingClientRect();
  return [x, y];
};

/**
 * With a mouse: each click places a corner. 2 quick ones finish, and so does 1
 * on the first corner, where the message says so.
 */
export const AnArea = meta.story({
  tags: ["in-dark"],
  args: { drawing: { ...drawing, corners: [] } },
  play: async ({ args, canvasElement }) => {
    const { c, map, isDrawn, says } = await readMap(canvasElement);
    await isDrawn();
    // There is a way out before there is a drawing.
    await expect(c.getByRole("button", { name: cancel })).toBeVisible();
    await click(map, 0.4, 0.4);
    await click(map, 0.6, 0.4);
    await expect(
      c.queryByRole("button", { name: draw.area.finish }),
    ).toBeNull();
    await click(map, 0.6, 0.6);
    await expect(cornersOf()).toHaveLength(3);
    await waitFor(() =>
      expect(c.getByRole("button", { name: draw.area.finish })).toBeEnabled(),
    );
    // The second click of a double-click is on the corner of the first.
    await click(map, 0.45, 0.65);
    await click(map, 0.45, 0.65);
    await expect(cornersOf()).toHaveLength(4);
    await expect(args.drawing.onFinish).toHaveBeenCalledOnce();
    await click(map, 0.4, 0.4);
    await says(fill(draw.area.onFirst, { noun: noun["water-body"] }));
    await expect(args.drawing.onFinish).toHaveBeenCalledTimes(2);
    await expect(cornersOf()).toHaveLength(4);
    // Nothing on the map was chosen.
    await expect(args.onSelectedIdsChange).not.toHaveBeenCalled();
  },
});

/** The message goes to the map's foot once the drawing is under it, and stays there while it is clear. */
export const ClearOfTheDrawing = meta.story({
  args: { drawing: { ...drawing, corners: [] } },
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const top = () =>
      c.getByRole("button", { name: cancel }).getBoundingClientRect().top;
    const middle = map.getBoundingClientRect().height / 2;
    await expect(top()).toBeLessThan(middle);
    await click(map, 0.5, 0.14);
    await waitFor(() => expect(top()).toBeGreaterThan(middle));
    await click(map, 0.6, 0.4);
    await userEvent.click(
      c.getByRole("button", { name: draw.area.removeLast }),
    );
    await expect(top()).toBeGreaterThan(middle);
  },
});

/** A corner that is dragged moves, and the map stays. The page hears of it once, as it is let go. */
export const MovingACorner = meta.story({
  args: { drawing: { ...drawing, corners: [] } },
  play: async ({ canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await click(map, 0.4, 0.4);
    const [placed] = cornersOf();
    mocked(drawing.onCornersChange).mockClear();
    await drag(map, [0.4, 0.4], [0.5, 0.5]);
    await expect(drawing.onCornersChange).toHaveBeenCalledOnce();
    const [moved] = cornersOf();
    await expect(cornersOf()).toHaveLength(1);
    await expect(moved?.[0]).toBeGreaterThan(placed?.[0] ?? 0);
    await expect(moved?.[1]).toBeLessThan(placed?.[1] ?? 0);
  },
});

/** With the keyboard: the map moves under a cross, Enter places, Escape takes back, then stops. */
export const WithKeys = meta.story({
  args: { drawing: { ...drawing, corners: [] } },
  play: async ({ args, canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    map.focus();
    const user = userEvent.setup({ delay: null });
    await user.keyboard("{ArrowRight}{ArrowRight}{Enter}");
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}{Enter}");
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}{Enter}");
    const [first, second, third] = cornersOf();
    await expect(second?.[1]).toBeLessThan(first?.[1] ?? 0);
    await expect(third?.[0]).toBeGreaterThan(second?.[0] ?? 0);
    // Enter where the last corner is.
    await user.keyboard("{Enter}");
    await expect(args.drawing.onFinish).toHaveBeenCalledOnce();
    await user.keyboard("{Escape}{Escape}{Escape}");
    await expect(cornersOf()).toHaveLength(0);
    await expect(args.drawing.onStop).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await expect(args.drawing.onStop).toHaveBeenCalledOnce();
  },
});

/** The outline is red until it is put right: no corner is added, but the last can go. */
export const CrossingItself = meta.story({
  args: {
    drawing: {
      ...drawing,
      corners: [at(120, 330), at(330, 300), at(150, 440), at(340, 410)],
      problem: true,
    },
    message: message(draw.area.crossesItself, true),
  },
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    mocked(drawing.onCornersChange).mockClear();
    await click(map, 0.5, 0.3);
    await expect(drawing.onCornersChange).not.toHaveBeenCalled();
    await userEvent.click(
      c.getByRole("button", { name: draw.area.removeLast }),
    );
    await expect(cornersOf()).toHaveLength(3);
  },
});

/** A tree and its canopy follow the pointer. */
export const APoint = meta.story({
  args: {
    drawing: {
      ...drawing,
      form: "point",
      obstacleType: "tree",
      corners: [],
      circle: 40,
      words: TREE,
    },
    message: message(fill(draw.point.next, { noun: noun.tree })),
  },
  tags: ["!test"],
});

/**
 * A page that stops drawing with the first point, and starts again with the
 * button. The second click of a double-click then has the map to itself.
 */
function OnePoint({ drawing, ...props }: ComponentProps<typeof Page>) {
  const [on, setOn] = useState(true);
  const now = useMemo(
    () => ({
      ...drawing,
      onCornersChange: (corners: MapPosition[]) => {
        drawing.onCornersChange(corners);
        setOn(false);
      },
    }),
    [drawing],
  );
  return (
    <>
      <Button onClick={() => setOn(true)}>{words.edit.title}</Button>
      <SiteMap {...props} drawing={on ? now : undefined} />
    </>
  );
}

const POINT: SiteMapDrawing = {
  ...drawing,
  form: "point",
  obstacleType: "tree",
  corners: [],
  words: TREE,
};

/** 2 quick clicks place 1 point, whether the page goes on drawing or not, and select nothing. */
export const ADoubleClickPlacesOne = meta.story({
  args: { drawing: POINT },
  play: async ({ args, canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await doubleClick(map);
    await expect(args.drawing.onCornersChange).toHaveBeenCalledOnce();
  },
});

export const AndSelectsNothing = meta.story({
  // Any click that the map takes as a choice then changes what is selected.
  args: { drawing: POINT, selectedIds: [PLOT_2.id] },
  render: (args) => <OnePoint {...args} />,
  play: async ({ args, canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await doubleClick(map);
    await expect(args.drawing.onCornersChange).toHaveBeenCalledOnce();
    await expect(args.onSelectedIdsChange).not.toHaveBeenCalled();
  },
});

const onMove = fn<(to: MapPosition) => void>();

/** The first click places a tree, which is then selected and can be moved. */
function Movable({
  drawing,
  asks,
  ...props
}: ComponentProps<typeof Page> & {
  /** Asks for its new place too. */
  asks?: SiteMapDrawing;
}) {
  const [tree, setTree] = useState<MapPosition>();
  if (!tree)
    return (
      <SiteMap
        {...props}
        drawing={{ ...drawing, onCornersChange: ([at]) => setTree(at) }}
      />
    );
  return (
    <SiteMap
      {...props}
      drawing={asks}
      shapes={[
        ...props.shapes,
        {
          id: "tree",
          name: "Tree 1",
          use: "obstacle",
          obstacleType: "tree",
          canopyWidth: 5,
          geometry: { type: "Point", coordinates: tree },
        },
      ]}
      selectedIds={["tree"]}
      movable={{ id: "tree", onMove }}
    />
  );
}

/** A drag moves a selected tree, and the page hears of it once. A drag beside it moves the map, and the tree with it. */
export const MovingAPoint = meta.story({
  args: { drawing: POINT, message: undefined },
  render: (args) => <Movable {...args} />,
  play: async ({ args, canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await click(map, 0.4, 0.4);
    // A press that stays where it is moves nothing, and the tree stays selected.
    await click(map, 0.4, 0.4);
    await drag(map, [0.6, 0.6], [0.7, 0.7]);
    await expect(onMove).not.toHaveBeenCalled();
    await expect(args.onSelectedIdsChange).not.toHaveBeenCalled();

    await drag(map, [0.4, 0.4], [0.45, 0.5]);
    await drag(map, [0.4, 0.4], [0.5, 0.5]);
    await expect(onMove).toHaveBeenCalledTimes(2);
    const [[near], [far]] = mocked(onMove).mock.calls as [
      [MapPosition],
      [MapPosition],
    ];
    await expect(far[0]).toBeGreaterThan(near[0]);
    await expect(far[1]).toBeCloseTo(near[1], 9);
  },
});

const onPlace = fn<(corners: MapPosition[]) => void>();

/** While its new place is asked for, a drag still moves the tree, and a click elsewhere is its new place. */
export const DraggingWhileItsPlaceIsAsked = meta.story({
  tags: ["!autodocs"],
  args: { drawing: POINT, message: undefined },
  render: (args) => (
    <Movable {...args} asks={{ ...POINT, onCornersChange: onPlace }} />
  ),
  play: async ({ canvasElement }) => {
    const { map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await click(map, 0.4, 0.4);
    await drag(map, [0.4, 0.4], [0.5, 0.5]);
    await expect(onMove).toHaveBeenCalledOnce();
    await expect(onPlace).not.toHaveBeenCalled();
    await click(map, 0.6, 0.3);
    await expect(onPlace).toHaveBeenCalledOnce();
    await expect(onMove).toHaveBeenCalledOnce();
  },
});

/** A finger that was down as a drawing stopped is not counted in the next one. */
export const DrawingAgain = meta.story({
  // Any click that the map takes as a choice then changes what is selected.
  args: { drawing: POINT, selectedIds: [PLOT_2.id] },
  render: (args) => <OnePoint {...args} />,
  play: async ({ args, canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const finger = { bubbles: true, pointerId: 7, pointerType: "touch" };
    await fireEvent(map, new PointerEvent("pointerdown", finger));
    await userEvent.click(c.getByRole("button", { name: TREE.place }));
    await fireEvent(map, new PointerEvent("pointerup", finger));
    // The same with a finger that was down as it started.
    await fireEvent(map, new PointerEvent("pointerdown", finger));
    await userEvent.click(c.getByRole("button", { name: words.edit.title }));
    await fireEvent(map, new PointerEvent("pointerup", finger));
    await click(map, 0.5, 0.5);
    await expect(args.drawing.onCornersChange).toHaveBeenCalledTimes(2);
    await click(map, 0.5, 0.5);
    await expect(args.onSelectedIdsChange).toHaveBeenCalled();
  },
});

/**
 * On a phone the message is at the map's foot, where thumbs are, and the cross
 * and the land around it are in sight. The button that places keeps its spot.
 */
export const OnAPhone = meta.story({
  globals: atMobile,
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    const press = (type: string) =>
      fireEvent(
        map,
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          clientX: 60,
          clientY: 300,
        }),
      );
    // A finger only moves the map. The button places.
    mocked(drawing.onCornersChange).mockClear();
    await press("pointerdown");
    await press("pointerup");
    await expect(drawing.onCornersChange).not.toHaveBeenCalled();
    const place = c.getByRole("button", { name: AREA.place });
    await userEvent.click(place);
    await expect(cornersOf()).toHaveLength(4);
    const cross = canvasElement.querySelector('[data-part="cross"]');
    await expect(
      c.getByText(draw.area.nextAtCross).getBoundingClientRect().top,
    ).toBeGreaterThan(cross?.getBoundingClientRect().bottom ?? Infinity);
    // A second tap is on the same button, whichever others came or went.
    const withAll = placeOf(place);
    while (cornersOf().length > 0)
      await userEvent.click(
        c.getByRole("button", { name: draw.area.removeLast }),
      );
    await expect(placeOf(place)).toEqual(withAll);
  },
});

/** On a tablet held sideways the button that places is at the right end, so that a second tap is on it again whichever others came or went. */
export const OnASidewaysTablet = meta.story({
  globals: atSidewaysTablet,
  args: {
    drawing: { ...drawing, corners: [] },
  },
  play: async ({ canvasElement }) => {
    const { c, map, isDrawn } = await readMap(canvasElement);
    await isDrawn();
    await drag(map, [0.3, 0.3], [0.3, 0.3], { pointerType: "touch" });
    const placeHere = c.getByRole("button", { name: AREA.place });
    const before = placeOf(placeHere);
    // The map moves under the cross between them.
    for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft"]) {
      await userEvent.click(placeHere);
      await expect(placeOf(placeHere)).toEqual(before);
      map.focus();
      await userEvent.keyboard(`{${key}}`);
    }
    await expect(
      c.getByRole("button", { name: draw.area.finish }),
    ).toBeVisible();
  },
});

/** A phone's map that is too short for + and − beside a message has them again once it is closed. */
export const ZoomOnAShortMap = meta.story({
  globals: atMobile,
  args: { className: "aspect-5/4" },
  render: function Short({ message: shown, ...args }) {
    const [closed, setClosed] = useState(false);
    return (
      <SiteMap
        {...args}
        drawing={undefined}
        message={
          closed || !shown
            ? undefined
            : {
                ...shown,
                close: { label: hideMessage, onClose: () => setClosed(true) },
              }
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const zoomIn = () => c.queryByRole("button", named(words.map.zoom.in));
    await c.findByRole("button", named(words.map.zoom.fit), LOADING);
    await expect(zoomIn()).toBeNull();
    await userEvent.click(c.getByRole("button", { name: hideMessage }));
    await waitFor(() => expect(zoomIn()).toBeVisible());
  },
});
