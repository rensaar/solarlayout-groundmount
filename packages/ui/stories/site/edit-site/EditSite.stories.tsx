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

/** The API sends no type for a removed obstacle. */
const without = (shapes: readonly SiteShape[], id: string): SiteShape[] =>
  shapes.map((shape) =>
    shape.id === id
      ? { ...shape, use: "left-out", obstacleType: undefined }
      : shape,
  );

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
            shape.id === id
              ? (first.find((it) => it.id === id && it.use !== "left-out") ?? {
                  ...shape,
                  use: "obstacle",
                  obstacleType: "building",
                })
              : shape,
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

/** Nothing is changed yet, so there is nothing to save. The focus follows an obstacle to the other list and back. */
export const RemovingAndBringingBack = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const button = (name: string) => c.getByRole("button", { name });
    const { name, id } = PUMP_HOUSE;
    const save = button(fill(edit.save, { revision: "4" }));
    const remove = fill(edit.removeOne, { name });
    const bringBack = fill(edit.bringBackOne, { name });
    await expect(save).toBeDisabled();

    await userEvent.click(button(remove));
    await expect(args.onRemove).toHaveBeenCalledWith(id);
    await expect(button(bringBack)).toHaveFocus();
    await expect(save).toBeEnabled();

    await userEvent.click(button(bringBack));
    await expect(args.onBringBack).toHaveBeenCalledWith(id);
    await expect(button(remove)).toHaveFocus();
    // A plot stays: only a file changes the land.
    await expect(
      c.queryByRole("button", {
        name: fill(edit.removeOne, { name: PLOT_2.name }),
      }),
    ).not.toBeInTheDocument();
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
