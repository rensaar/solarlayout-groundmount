import { type ComponentProps, useState } from "react";
import { Button } from "@rensaar/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import { EditSite } from "../../../src/site/edit-site";
import type { SiteShape } from "../../../src/site/site-map";
import { atMobile } from "../../viewports";
import { words } from "../../words";
import { PLOT_2, POWER_LINE, PUMP_HOUSE, SITE } from "../site-map/site-demo";

const { details, edit } = words;

const ON_SITE = SITE.filter(
  ({ use }) => use === "plot" || use === "obstacle",
).map((shape) => ({ ...shape, statuses: undefined }));

/** A removed obstacle keeps its type and facts. */
const without = (shapes: readonly SiteShape[], id: string): SiteShape[] =>
  shapes.map((shape) =>
    shape.id === id ? { ...shape, use: "left-out" } : shape,
  );

/** More obstacles than the list can show at once. */
const HUTS = Array.from({ length: 40 }, (_, i) => ({
  ...PUMP_HOUSE,
  id: `hut-${String(i + 1)}`,
  name: `Hut ${String(i + 1)}`,
}));

const TYPES: ComponentProps<typeof EditSite>["types"] = [
  { type: "tree", forms: ["point", "area"] },
  { type: "water-body", forms: ["area"] },
  { type: "transmission-line", forms: ["line"] },
];

/** Keeps the draft, as the API does. */
function Example({
  shapes: first,
  selectedId: firstId,
  onSelect,
  onRemove,
  onBringBack,
  ...props
}: ComponentProps<typeof EditSite>) {
  const [shapes, setShapes] = useState(first);
  const [selectedId, setSelectedId] = useState(firstId);
  return (
    <EditSite
      {...props}
      shapes={shapes}
      changes={shapes.filter(({ use }) => use === "left-out").length}
      selectedId={selectedId}
      onSelect={(id) => {
        setSelectedId(id);
        onSelect(id);
      }}
      onRemove={(id) => {
        setSelectedId(undefined);
        setShapes(without(shapes, id));
        onRemove(id);
      }}
      onBringBack={(id) => {
        setShapes(
          shapes.map((shape) =>
            shape.id === id ? { ...shape, use: "obstacle" } : shape,
          ),
        );
        onBringBack(id);
      }}
    />
  );
}

/** A tree that this edit added, as the API answers. */
const tree = (n: number): SiteShape => ({
  ...PUMP_HOUSE,
  id: `tree-${String(n)}`,
  name: `Tree ${String(n)}`,
  area: undefined,
  obstacleType: "tree",
  height: 10,
  canopyWidth: 5,
  change: "added",
});

const NEW_LINE: SiteShape = {
  ...POWER_LINE,
  id: "line-new",
  name: "Transmission line 1",
  voltage: undefined,
  change: "added",
};

/** Its map only stands for the drawing: 1 button places a tree and 1 stops. */
function Drawing({ shapes: first, ...props }: ComponentProps<typeof EditSite>) {
  const [trees, setTrees] = useState(0);
  const [adding, setAdding] = useState(props.adding);
  const [selectedId, setSelectedId] = useState(props.selectedId);
  return (
    <EditSite
      {...props}
      asks={props.asks && selectedId === props.selectedId}
      shapes={[
        ...first,
        ...Array.from({ length: trees }, (_, i) => tree(i + 1)),
      ]}
      changes={trees}
      adding={adding}
      onAdding={(next) => {
        setAdding(next);
        setSelectedId(undefined);
      }}
      selectedId={selectedId}
      onSelect={setSelectedId}
      map={
        <div className="flex h-full items-center justify-center gap-2 bg-subtle">
          {adding?.type ? (
            <>
              <Button onClick={() => setTrees(trees + 1)}>
                {edit.draw.place}
              </Button>
              <Button onClick={() => setAdding(undefined)}>
                {edit.draw.stop}
              </Button>
            </>
          ) : null}
        </div>
      }
    />
  );
}

const meta = preview.meta({
  title: "Site/Edit site",
  component: EditSite,
  args: {
    words,
    project: "Bhadla",
    revision: 3,
    nextRevision: 4,
    shapes: ON_SITE,
    changes: 0,
    onLeave: fn(),
    onDiscard: fn(),
    onUndo: fn(),
    onSelect: fn(),
    onShow: fn(),
    onChange: fn(),
    onRemove: fn(),
    onBringBack: fn(),
    onSave: fn(),
    map: (
      <div className="relative flex h-full min-h-chart-min-height items-center justify-center bg-subtle">
        <p className="p-4 text-sm text-muted">The map</p>
      </div>
    ),
    className: "h-dvh",
  },
  render: (args) => <Example {...args} />,
});

/** An obstacle is removed. It waits at the top, to bring back, until the change is saved. */
export const Removed = meta.story({
  tags: ["in-dark"],
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id) },
});

/** A phone keeps the map in view above the list. */
export const OnAPhone = meta.story({
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id) },
  globals: atMobile,
});

/**
 * The list stays where it is when an obstacle leaves it, and the focus goes to
 * the next one, so that several can be removed one after another.
 */
export const RemovingAndBringingBack = meta.story({
  args: { shapes: [...HUTS, PLOT_2] },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    const remove = (n: number) =>
      button(fill(edit.removeOne, { name: `Hut ${String(n)}` }));
    const bringBack = (n: number) =>
      button(fill(edit.bringBackOne, { name: `Hut ${String(n)}` }));
    const top = (it: HTMLElement) => Math.round(it.getBoundingClientRect().top);
    const save = button(fill(edit.save, { revision: "4" }));
    await expect(save).toBeDisabled();
    // A plot stays: only a file changes the land.
    await expect(
      c.queryByRole("button", {
        name: fill(edit.removeOne, { name: PLOT_2.name }),
      }),
    ).not.toBeInTheDocument();

    // The first one makes the list of the removed, above this list.
    for (const [gone, next] of [
      [1, 2],
      [20, 21],
      [21, 22],
    ] as const) {
      remove(gone).scrollIntoView({ block: "center" });
      const was = top(remove(gone));
      await userEvent.click(remove(gone));
      await expect(args.onRemove).toHaveBeenLastCalledWith(
        `hut-${String(gone)}`,
      );
      await expect(remove(next)).toHaveFocus();
      await expect(top(remove(next))).toBe(was);
    }
    await expect(save).toBeEnabled();
    // The last one has none after it.
    await userEvent.click(remove(40));
    await expect(remove(39)).toHaveFocus();

    await userEvent.click(bringBack(20));
    await expect(args.onBringBack).toHaveBeenLastCalledWith("hut-20");
    await expect(bringBack(21)).toHaveFocus();
    await userEvent.click(bringBack(40));
    await expect(bringBack(21)).toHaveFocus();
    await userEvent.click(bringBack(21));
    await userEvent.click(bringBack(1));
    await expect(c.getByRole("heading", { name: edit.onSite })).toHaveFocus();
  },
});

/** The person chooses what to add, draws it, and has the way to the next one under the focus. */
export const Adding = meta.story({
  tags: ["in-dark"],
  args: { types: TYPES, shapes: [...HUTS, PLOT_2] },
  render: (args) => <Drawing {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    await userEvent.click(button(edit.add.start));
    await expect(button(words.shape.type.tree)).toHaveFocus();
    // Back, and nothing was begun.
    await userEvent.click(button(edit.all));
    await expect(button(edit.add.start)).toHaveFocus();
    await userEvent.click(button(edit.add.start));
    await userEvent.click(button(words.shape.type.tree));
    await expect(c.getByRole("combobox", { name: details.type })).toHaveValue(
      "tree",
    );
    // The usual form first, and another on choice.
    const form = (name: string) => c.getByRole("radio", { name });
    await expect(form(edit.add.kinds.point)).toBeChecked();
    await userEvent.click(form(edit.add.kinds.area));
    await expect(form(edit.add.kinds.area)).toBeChecked();
    await userEvent.click(button(edit.draw.place));
    // In sight of someone at the top of the list, with what the tree got.
    await expect(
      c.getByText("Tree 1").getBoundingClientRect().top,
    ).toBeGreaterThan(
      c.getByRole("combobox", { name: details.type }).getBoundingClientRect()
        .bottom,
    );
    await expect(
      c.getByText(fill(edit.add.facts.height, { value: "10" }), {
        exact: false,
      }),
    ).toBeVisible();
    await userEvent.click(button(edit.draw.stop));
    await expect(button(edit.add.another)).toHaveFocus();
  },
});

export const ChoosingAType = meta.story({
  tags: ["!test"],
  args: { types: TYPES, adding: {} },
});

/** A line was just drawn: its voltage is asked, in sight on a phone too, and the way on is to the next one. */
export const AskingForTheVoltage = meta.story({
  globals: atMobile,
  args: {
    types: TYPES,
    selectedId: NEW_LINE.id,
    asks: true,
    shapes: [...ON_SITE, NEW_LINE],
  },
  // The browser's own bars leave less than the whole height.
  render: (args) => (
    <div className="grid h-dvh grid-rows-6">
      <div className="row-span-5 min-h-0">
        <Drawing {...args} className="h-full" />
      </div>
    </div>
  ),
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("button", { name: edit.all })).toHaveFocus();
    const save = c.getByRole("button", {
      name: fill(edit.save, { revision: "4" }),
    });
    await expect(
      c.getByText(details.voltageHelp).getBoundingClientRect().bottom,
    ).toBeLessThan(save.getBoundingClientRect().top);
    await userEvent.type(
      c.getByRole("textbox", { name: details.voltage }),
      "132{Enter}",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ voltage: 132 });
    await userEvent.click(c.getByRole("button", { name: edit.add.another }));
    await userEvent.click(c.getByRole("button", { name: edit.all }));
    // The list is at its top, however far the details were scrolled.
    await expect(
      c.getByRole("heading", { name: edit.add.added }).getBoundingClientRect()
        .top,
    ).toBeGreaterThan(
      c.getByRole("button", { name: edit.add.another }).getBoundingClientRect()
        .bottom,
    );
  },
});

/** On a phone a drawing has the list's height. The list comes back where the person was in it. */
export const DrawingOnAPhone = meta.story({
  globals: atMobile,
  args: { types: TYPES, shapes: [...HUTS, PLOT_2] },
  render: (args) => <Drawing {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    const row = button(fill(edit.removeOne, { name: "Hut 20" }));
    const save = button(fill(edit.save, { revision: "4" }));
    row.scrollIntoView({ block: "center" });
    // The browser says where the list is once it has drawn it.
    await new Promise(requestAnimationFrame);
    const was = Math.round(row.getBoundingClientRect().top);
    await userEvent.click(button(edit.add.start));
    await userEvent.click(button(words.shape.type.tree));
    const map = button(edit.draw.stop).parentElement;
    await expect(row.checkVisibility()).toBe(false);
    // Under the map there is only what a tree can be drawn as, and Save.
    const forms = c.getByRole("radiogroup", { name: edit.add.drawAs });
    await expect(map?.getBoundingClientRect().bottom).toBeGreaterThan(
      forms.getBoundingClientRect().top - 48,
    );
    await expect(forms.getBoundingClientRect().bottom).toBeGreaterThan(
      save.getBoundingClientRect().top - 48,
    );
    await userEvent.click(button(edit.draw.place));
    await userEvent.click(button(edit.draw.place));
    await expect(save).toBeEnabled();
    await userEvent.click(button(edit.draw.stop));
    await expect(Math.round(row.getBoundingClientRect().top)).toBe(was);
  },
});

/** An obstacle's details take the list's place. A new name is kept once it is finished, and an empty one is not. */
export const Details = meta.story({
  tags: ["in-dark"],
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const row = () =>
      c.getByRole("button", { name: new RegExp(`^${POWER_LINE.name}`) });
    await userEvent.click(row());
    const back = c.getByRole("button", { name: edit.all });
    await expect(back).toHaveFocus();

    const name = c.getByRole("textbox", { name: details.name });
    await userEvent.clear(name);
    await userEvent.type(name, "North line");
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenLastCalledWith({
      name: "North line",
    });
    await userEvent.clear(name);
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(name).toHaveValue(POWER_LINE.name);

    await userEvent.click(back);
    await expect(row()).toHaveFocus();
    await userEvent.click(row());
  },
});

/** Its map only stands for the new shape: 1 button places it. */
function Redrawing(props: ComponentProps<typeof EditSite>) {
  const [id, setId] = useState<string>();
  return (
    <Example
      {...props}
      redrawing={id !== undefined}
      onRedraw={(next) => {
        setId(next);
        props.onRedraw?.(next);
      }}
      map={
        <div className="flex h-full items-center justify-center bg-subtle">
          {id === undefined ? null : (
            <Button onClick={() => setId(undefined)}>{edit.draw.place}</Button>
          )}
        </div>
      }
    />
  );
}

const TREE_1: SiteShape = {
  ...tree(1),
  geometry: { type: "Point", coordinates: [75.9, 17.6] },
  redrawable: true,
};
const NEW_POND: SiteShape = {
  ...PUMP_HOUSE,
  id: "pond-new",
  name: "Pond 1",
  obstacleType: "water-body",
  change: "added",
  redrawable: true,
};

/**
 * An obstacle that was added by hand can move, or be drawn again when it is a
 * line or an area. On a phone the map then has the room, and the details come
 * back after.
 */
export const MovingOrDrawingAgain = meta.story({
  globals: atMobile,
  args: {
    shapes: [...ON_SITE, TREE_1, NEW_POND],
    selectedId: TREE_1.id,
    onRedraw: fn(),
  },
  render: (args) => <Redrawing {...args} />,
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    const open = async (name: string) => {
      await userEvent.click(button(edit.all));
      await userEvent.click(
        c.getByRole("button", { name: new RegExp(`^${name}`) }),
      );
    };
    const name = c.getByRole("textbox", { name: details.name });
    await userEvent.click(button(edit.redraw.move));
    await expect(args.onRedraw).toHaveBeenLastCalledWith(TREE_1.id);
    await expect(name.checkVisibility()).toBe(false);
    await userEvent.click(button(edit.draw.place));
    await expect(name.checkVisibility()).toBe(true);
    await expect(button(edit.redraw.move)).toHaveFocus();

    await open(NEW_POND.name);
    await expect(button(edit.redraw.again)).toBeVisible();
    // The API says which can: a shape from a file stays as the file has it.
    await open(PUMP_HOUSE.name);
    await expect(
      c.queryByRole("button", { name: edit.redraw.again }),
    ).toBeNull();
  },
});

/** A plot can only get another name here. */
export const PlotDetails = meta.story({ args: { selectedId: PLOT_2.id } });

/** The save is on its way: a second click asks for nothing. */
export const Saving = meta.story({
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id), saving: true },
});
