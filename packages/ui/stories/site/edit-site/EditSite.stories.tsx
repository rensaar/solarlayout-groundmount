import { type ComponentProps, useState } from "react";
import { Button } from "@rensaar/ui";
import {
  expect,
  fireEvent,
  fn,
  mocked,
  userEvent,
  within,
} from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import { EditSite } from "../../../src/site/edit-site";
import { ChoiceStep } from "../../../src/site/import-wizard";
import { SiteMap, type SiteShape } from "../../../src/site/site-map";
import { atMobile, atSidewaysPhone } from "../../viewports";
import { words } from "../../words";
import {
  LIMITS,
  PLOT_2,
  POWER_LINE,
  PUMP_HOUSE,
  SITE,
} from "../site-map/site-demo";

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
      changed={shapes.some(({ use }) => use === "left-out")}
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

const { cancel, draw } = edit;

/** A group's heading: its name, then how many it holds. */
const group = (c: ReturnType<typeof within>, name: string) =>
  c.getByRole("button", { name: new RegExp(`^${name} \\d`) });

/** Opens a group, and waits until it is all open. */
async function openGroup(canvasElement: HTMLElement, name: string) {
  await userEvent.click(group(within(canvasElement), name));
  await Promise.all(
    canvasElement
      .getAnimations({ subtree: true })
      .map((animation) => animation.finished),
  );
}

/** Its map only stands for the drawing: 1 button adds a tree, which ends it, and 1 leaves it. */
function Drawing({ shapes: first, ...props }: ComponentProps<typeof EditSite>) {
  const [trees, setTrees] = useState(0);
  const [adding, setAdding] = useState(props.adding);
  const [selectedId, setSelectedId] = useState(props.selectedId);
  return (
    <EditSite
      {...props}
      shapes={[
        ...first,
        ...Array.from({ length: trees }, (_, i) => tree(i + 1)),
      ]}
      changed={trees > 0}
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
              <Button
                onClick={() => {
                  setTrees(trees + 1);
                  setAdding(undefined);
                  setSelectedId(tree(trees + 1).id);
                }}
              >
                {draw.area.finish}
              </Button>
              <Button onClick={() => setAdding(undefined)}>{cancel}</Button>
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
    shapes: ON_SITE,
    changed: false,
    area: 2_864_000,
    plotSetback: { distance: 6, from: "default", withoutOwn: 6 },
    onPlotSetback: fn(),
    buildable: { area: 2_512_000, shown: false, onShownChange: fn() },
    limits: LIMITS,
    types: TYPES,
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

/** At rest: the site in groups, all closed. */
export const AtRest = meta.story();

/** The site has 1 setback for all its plots. One that was given leads back to the default. */
export const PlotSetback = meta.story({
  args: { plotSetback: { distance: 8, from: "site", withoutOwn: 6 } },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const { of, use } = details.setback;
    await userEvent.click(
      c.getByRole("button", { name: fill(use, { value: "6 m" }) }),
    );
    await expect(args.onPlotSetback).toHaveBeenLastCalledWith(undefined);
    const box = c.getByRole("textbox", { name: of.site.label });
    // The click selects the old number, so what is typed is not added to it.
    await userEvent.click(box);
    await userEvent.keyboard("12{Enter}");
    await expect(args.onPlotSetback).toHaveBeenLastCalledWith(12);
  },
});

/** A plot with its own setback says what the site has, and can go back to it. */
export const PlotWithItsOwnSetback = meta.story({
  tags: ["!test"],
  args: {
    shapes: ON_SITE.map((shape) =>
      shape.id === PLOT_2.id
        ? { ...shape, setback: { distance: 10, from: "own", withoutOwn: 6 } }
        : shape,
    ),
    selectedId: PLOT_2.id,
  },
});

/** The API asks to check a setback that is larger than any default: at its field, and in the list. */
export const SetbackToCheck = meta.story({
  args: {
    plotSetback: { distance: 68, from: "site", withoutOwn: 6, toCheck: true },
    shapes: ON_SITE.map((shape) =>
      shape.id === PLOT_2.id
        ? {
            ...shape,
            setback: {
              distance: 1020,
              from: "own",
              withoutOwn: 68,
              toCheck: true,
            },
          }
        : shape,
    ),
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText(details.setback.toCheck)).toBeVisible();
    await userEvent.click(
      c.getByRole("button", {
        name: new RegExp(`^${words.edit.groups.plots}`),
      }),
    );
    const { setback } = words.wizard.obstacles.missing;
    // Only the plot that has its own, and not those that follow the site.
    await expect(c.getAllByText(setback)).toHaveLength(1);
  },
});

/** An obstacle is removed. It waits at the top, to bring back, until the change is saved. */
export const Removed = meta.story({
  tags: ["!test"],
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id) },
});

const { overlap } = words.wizard;
const { change, changeOne, solved } = overlap;
const PAIR = { one: "Plot 1", other: "Plot 2" };

/** Plots of a site from before overlap. The question about them has the list's place, and the focus goes there and back. */
export const PlotsOverlap = meta.story({
  args: {
    shapes: ON_SITE.map((shape) =>
      shape.id === PLOT_2.id
        ? { ...shape, overlaps: [{ id: "plot-1", name: "Plot 1", area: 240 }] }
        : shape,
    ),
    reason: plural(1, words.wizard.changes.reason["plots-overlap"]),
    changed: true,
  },
  render: function PlotsOverlap(args) {
    const [asked, setAsked] = useState(false);
    return (
      <EditSite
        {...args}
        overlap={{
          text: fill(overlap.beforeSave.only, PAIR),
          onSolve: () => {
            setAsked(true);
          },
        }}
        question={
          asked
            ? {
                id: "a-b",
                panel: (
                  <ChoiceStep
                    title={fill(overlap.title.overlap, PAIR)}
                    body={overlap.body.need}
                    label={words.wizard.question.options}
                    choices={[
                      {
                        id: "join",
                        label: overlap.join.label,
                        action: overlap.join.action,
                      },
                    ]}
                    onAnswer={fn()}
                    back={{
                      label: words.wizard.back,
                      onClick: () => {
                        setAsked(false);
                      },
                    }}
                  />
                ),
              }
            : undefined
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("button", { name: edit.save })).toBeDisabled();
    await userEvent.click(c.getByRole("button", { name: overlap.solve }));
    await expect(
      c.getByRole("heading", { name: fill(overlap.title.overlap, PAIR) }),
    ).toHaveFocus();
    await userEvent.click(c.getByRole("button", { name: words.wizard.back }));
    await expect(c.getByRole("button", { name: overlap.solve })).toHaveFocus();
  },
});

/** What happened to land that 2 plots shared, 1 line for each kind. Several of a kind open from their number. */
export const OverlapsSolved = meta.story({
  args: {
    solved: [
      {
        kind: "strip",
        summary: plural(2, solved.several.strip),
        lines: ["Plot 2", "Plot 3"].map((other) => ({
          id: other,
          pair: `Plot 1-${other}`,
          text: fill(solved.strip, { area: "210 m²", keeper: "Plot 1", other }),
        })),
      },
      {
        kind: "joined",
        summary: plural(1, solved.several.joined),
        lines: [
          {
            id: "j",
            text: fill(solved.joined, { names: "Plot 4 and Plot 5" }),
          },
        ],
      },
    ],
    onSolvedChange: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    // The strips are behind their number, and a joined plot is not asked again.
    await expect(
      c.queryByRole("button", { name: new RegExp(`^${change}:`) }),
    ).toBe(null);
    await userEvent.click(
      c.getByRole("button", { name: words.wizard.check.repairs.see }),
    );
    await userEvent.click(
      c.getByRole("button", {
        name: fill(changeOne, {
          text: fill(solved.strip, {
            area: "210 m²",
            keeper: "Plot 1",
            other: "Plot 3",
          }),
        }),
      }),
    );
    await expect(args.onSolvedChange).toHaveBeenLastCalledWith("Plot 1-Plot 3");
  },
});

/** A phone keeps the map in view above the list. */
export const OnAPhone = meta.story({
  tags: ["!test"],
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id) },
  globals: atMobile,
});

/**
 * A phone on its side gives the map the whole page. A button on the map opens
 * the list beside it, and so does an obstacle that the person selects. While
 * something is drawn the map has the room again.
 */
export const OnItsSide = meta.story({
  globals: atSidewaysPhone,
  render: function OnItsSide(args) {
    const [adding, setAdding] = useState(args.adding);
    const [selectedId, setSelectedId] = useState<string>();
    return (
      <EditSite
        {...args}
        adding={adding}
        onAdding={setAdding}
        selectedId={selectedId}
        onSelect={setSelectedId}
        map={
          <SiteMap
            words={words}
            shapes={ON_SITE}
            selectedIds={selectedId === undefined ? [] : [selectedId]}
            onSelectedIdsChange={(ids) => {
              setSelectedId(ids[0]);
            }}
            className="h-full"
            // Stands for a press on the obstacle.
            toasts={
              <Button
                className="absolute"
                onClick={() => {
                  setSelectedId(PUMP_HOUSE.id);
                }}
              >
                {PUMP_HOUSE.name}
              </Button>
            }
          />
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const list = await c.findByRole("button", { name: edit.site });
    const add = () => c.queryByRole("button", { name: edit.add.start });
    const forms = () => c.queryByRole("radiogroup", { name: edit.add.drawAs });
    await expect(add()).toBeNull();
    await expect(c.queryByText(words.legend.title)).toBeNull();
    await userEvent.click(c.getByRole("button", { name: PUMP_HOUSE.name }));
    await userEvent.click(c.getByRole("button", { name: edit.all }));
    await userEvent.click(list);
    await expect(add()).toBeNull();
    await userEvent.click(list);
    await expect(list).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(add() as HTMLElement);
    await userEvent.click(
      c.getByRole("button", { name: words.shape.type.tree }),
    );
    await expect(list).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(list);
    await expect(forms()).toBeVisible();
    await userEvent.click(list);
    await expect(forms()).toBeNull();
  },
});

/**
 * The list stays where it is when an obstacle leaves it, and the focus goes to
 * the next one, so that several can be removed one after another. That holds
 * while the list of the removed is open above it too.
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
    const removeAndStay = async (gone: number, next: number) => {
      const was = top(remove(gone));
      await userEvent.click(remove(gone));
      await expect(args.onRemove).toHaveBeenLastCalledWith(
        `hut-${String(gone)}`,
      );
      await expect(remove(next)).toHaveFocus();
      await expect(top(remove(next))).toBe(was);
    };
    await expect(button(edit.save)).toBeDisabled();
    await openGroup(canvasElement, edit.groups.buildings);
    // The first one is at the top of the list: nothing is scrolled.
    await removeAndStay(1, 2);
    await expect(button(edit.save)).toBeEnabled();

    await openGroup(canvasElement, edit.removed);
    await removeAndStay(2, 3);
    remove(20).scrollIntoView({ block: "center" });
    await removeAndStay(20, 21);
    // The last one has none after it.
    await userEvent.click(remove(40));
    await expect(remove(39)).toHaveFocus();

    await userEvent.click(bringBack(2));
    await expect(args.onBringBack).toHaveBeenLastCalledWith("hut-2");
    await expect(bringBack(20)).toHaveFocus();
    await userEvent.click(bringBack(40));
    await expect(bringBack(20)).toHaveFocus();
    await userEvent.click(bringBack(20));
    await userEvent.click(bringBack(1));
    await expect(button(edit.add.start)).toHaveFocus();
  },
});

/** The person chooses what to add and what to draw it as. Once it is added its details are open. */
export const Adding = meta.story({
  args: { types: TYPES, shapes: [...HUTS, PLOT_2] },
  render: (args) => <Drawing {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    const treeType = () =>
      c.getByRole("button", { name: words.shape.type.tree });
    await userEvent.click(button(edit.add.start));
    await expect(treeType()).toHaveFocus();
    // Back, and nothing was begun.
    await userEvent.click(button(cancel));
    await expect(button(edit.add.start)).toHaveFocus();
    await userEvent.click(button(edit.add.start));
    await userEvent.click(treeType());
    // The usual form first, and another on choice.
    const form = (name: string) =>
      c.getByRole("radio", { name: new RegExp(`^${name}`) });
    await expect(form(edit.add.kinds.point)).toBeChecked();
    await userEvent.click(form(edit.add.kinds.area));
    await expect(form(edit.add.kinds.area)).toBeChecked();
    await userEvent.click(button(draw.area.finish));
    await expect(c.getByRole("textbox", { name: details.name })).toHaveValue(
      "Tree 1",
    );
    await expect(button(edit.all)).toHaveFocus();
  },
});

export const ChoosingAType = meta.story({
  tags: ["!test"],
  args: { types: TYPES, adding: {} },
});

export const DrawingATree = meta.story({
  tags: ["!test"],
  args: { types: TYPES, adding: { type: "tree" } },
});

/** On a phone a drawing has the list's height. The list comes back where the person was in it. */
export const DrawingOnAPhone = meta.story({
  globals: atMobile,
  args: { types: TYPES, shapes: [...HUTS, PLOT_2] },
  render: (args) => <Drawing {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    await openGroup(canvasElement, edit.groups.buildings);
    const row = button(fill(edit.removeOne, { name: "Hut 20" }));
    const scrolled = new Promise((resolve) => {
      canvasElement.addEventListener("scroll", resolve, {
        capture: true,
        once: true,
      });
    });
    row.scrollIntoView({ block: "center" });
    await scrolled;
    const was = Math.round(row.getBoundingClientRect().top);
    await userEvent.click(button(edit.add.start));
    await userEvent.click(button(words.shape.type.tree));
    const map = button(cancel).parentElement;
    await expect(row.checkVisibility()).toBe(false);
    // Under the map there is only what a tree can be drawn as.
    const forms = c.getByRole("radiogroup", { name: edit.add.drawAs });
    await expect(map?.getBoundingClientRect().bottom).toBeGreaterThan(
      forms.getBoundingClientRect().top - 48,
    );
    await expect(forms.getBoundingClientRect().bottom).toBeGreaterThan(
      canvasElement.getBoundingClientRect().bottom - 48,
    );
    await userEvent.click(button(cancel));
    await expect(Math.round(row.getBoundingClientRect().top)).toBe(was);
  },
});

/** An obstacle's details take the list's place, and going back opens its group. A new name is kept once it is finished, and an empty one is not. */
export const Details = meta.story({
  tags: ["in-dark"],
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const LINE = new RegExp(`^${POWER_LINE.name}`);
    await openGroup(canvasElement, edit.groups.lines);
    await userEvent.click(c.getByRole("button", { name: LINE }));
    const back = c.getByRole("button", { name: edit.all });
    await expect(back).toHaveFocus();

    const name = c.getByRole("textbox", { name: details.name });
    await userEvent.clear(name);
    await userEvent.type(name, "North line");
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenLastCalledWith({
      name: "North line",
    });
    await userEvent.clear(name);
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(name).toHaveValue(POWER_LINE.name);

    await userEvent.click(back);
    const row = c.getByRole("button", { name: LINE });
    await expect(row).toHaveFocus();
    await userEvent.click(row);
  },
});

/**
 * On an iPhone, a tap on a button leaves the focus in the box. What is typed
 * there goes out before the save, and before an undo or a redo.
 */
export const SavedWhileTyping = meta.story({
  tags: ["!autodocs"],
  args: {
    shapes: without(ON_SITE, PUMP_HOUSE.id),
    selectedId: PLOT_2.id,
    onRedo: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const name = c.getByRole("textbox", { name: details.name });
    const order: string[] = [];
    mocked(args.onChange).mockImplementation((facts) => {
      order.push(facts.name ?? "");
    });
    for (const [label, act] of [
      [words.wizard.undo, args.onUndo],
      [words.wizard.redo, args.onRedo],
      [edit.save, args.onSave],
    ] as const) {
      mocked(act)?.mockImplementation(() => {
        order.push(label);
      });
      await userEvent.clear(name);
      await userEvent.type(name, `Before ${label}`);
      await fireEvent.click(c.getByRole("button", { name: label }));
    }
    await expect(order).toStrictEqual(
      [words.wizard.undo, words.wizard.redo, edit.save].flatMap((label) => [
        `Before ${label}`,
        label,
      ]),
    );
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
            <Button onClick={() => setId(undefined)}>{draw.area.finish}</Button>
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
    const open = async (its: string, name: string) => {
      await userEvent.click(button(edit.all));
      await openGroup(canvasElement, its);
      await userEvent.click(
        c.getByRole("button", { name: new RegExp(`^${name}`) }),
      );
    };
    const name = c.getByRole("textbox", { name: details.name });
    await userEvent.click(button(edit.redraw.move));
    await expect(args.onRedraw).toHaveBeenLastCalledWith(TREE_1.id);
    await expect(name.checkVisibility()).toBe(false);
    await userEvent.click(button(draw.area.finish));
    await expect(name.checkVisibility()).toBe(true);
    await expect(button(edit.redraw.move)).toHaveFocus();

    await open(edit.groups.water, NEW_POND.name);
    await expect(button(edit.redraw.again)).toBeVisible();
    // The API says which can: a shape from a file stays as the file has it.
    await open(edit.groups.buildings, PUMP_HOUSE.name);
    await expect(
      c.queryByRole("button", { name: edit.redraw.again }),
    ).toBeNull();
  },
});

/** A plot can only get another name here. */
export const PlotDetails = meta.story({
  tags: ["!test"],
  args: { selectedId: PLOT_2.id },
});

/** The save is on its way: a second click asks for nothing. */
export const Saving = meta.story({
  tags: ["!test"],
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id), saving: true },
});
