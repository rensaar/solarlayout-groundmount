import { type ComponentProps, useState } from "react";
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

/** A plot can only get another name here. */
export const PlotDetails = meta.story({ args: { selectedId: PLOT_2.id } });

/** The save is on its way: a second click asks for nothing. */
export const Saving = meta.story({
  args: { shapes: without(ON_SITE, PUMP_HOUSE.id), saving: true },
});
