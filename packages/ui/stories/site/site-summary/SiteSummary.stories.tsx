import { type ComponentProps, useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import { SiteSummary } from "../../../src/site/site-summary";
import { words } from "../../words";
import {
  PLOT_2,
  PLOT_3,
  POWER_LINE,
  PUMP_HOUSE,
  SITE,
} from "../site-map/site-demo";

const { site } = words;

// Once confirmed, a site holds plots and obstacles only, with nothing to fix.
const CONFIRMED = SITE.filter(
  ({ use }) => use === "plot" || use === "obstacle",
).map((shape) => ({
  ...shape,
  statuses: shape.voltageToCheck ? shape.statuses : undefined,
  ...(shape.id === PLOT_2.id
    ? {
        overlaps: [{ id: PLOT_3.id, name: PLOT_3.name, area: 4_000 }],
        setback: { distance: 10, from: "own" as const, withoutOwn: 6 },
      }
    : {}),
}));

/** Keeps the selection, as the site page does. */
function Example({
  selectedIds: initial = [],
  onSelect,
  onClear,
  buildable,
  ...props
}: ComponentProps<typeof SiteSummary>) {
  const [selectedIds, setSelectedIds] = useState(initial);
  const [shown, setShown] = useState(buildable?.shown ?? false);
  return (
    <SiteSummary
      {...props}
      selectedIds={selectedIds}
      onSelect={(id) => {
        setSelectedIds([id]);
        onSelect?.(id);
      }}
      onClear={() => {
        setSelectedIds([]);
        onClear?.();
      }}
      buildable={buildable && { ...buildable, shown, onShownChange: setShown }}
      className="w-canvas-inspector-width max-w-full rounded-lg border"
    />
  );
}

const meta = preview.meta({
  title: "Site/Site summary",
  component: SiteSummary,
  args: {
    words,
    shapes: CONFIRMED,
    area: 54_200,
    sumOfPlotAreas: 58_200,
    outerEdge: 1_304,
    plotSetback: 6,
    buildable: { area: 41_000, shown: false, onShownChange: fn() },
    onSelect: fn(),
    onClear: fn(),
    onShow: fn(),
    onEditFacts: fn(),
    onRemoveObstacle: fn(),
  },
  render: (args) => <Example {...args} />,
});

/** Nothing selected. Plots share land, and a line's voltage is not known. */
export const Site = meta.story({
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: fill(site.show.label, { name: POWER_LINE.name }),
      }),
    );
    await expect(args.onShow).toHaveBeenCalledWith(POWER_LINE.id);
  },
});

/** A plot's record takes the lists' place, with its holes, its overlaps and a setback that differs from the site's. */
export const PlotSelected = meta.story({
  tags: ["!test", "in-dark"],
  args: { selectedIds: [PLOT_2.id] },
});

/**
 * An obstacle's record, with the ways to change it. The focus follows the
 * person: to the way back when the list goes, and to the row they came from.
 */
export const ObstacleSelected = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const row = () =>
      c.getByRole("button", { name: new RegExp(`^${PUMP_HOUSE.name}`) });
    const back = () => c.getByRole("button", { name: site.all });
    await userEvent.click(
      c.getByRole("button", {
        name: new RegExp(`^${words.shape.type.building}`),
      }),
    );
    await userEvent.click(row());
    await expect(back()).toHaveFocus();
    await userEvent.click(back());
    await expect(row()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(back()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(row()).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await userEvent.click(c.getByRole("button", { name: site.remove }));
    await expect(args.onRemoveObstacle).toHaveBeenCalledWith(PUMP_HOUSE.id);
    await userEvent.click(c.getByRole("button", { name: site.editFacts }));
    await expect(args.onEditFacts).toHaveBeenCalledWith(PUMP_HOUSE.id);
  },
});

/** Plots that share no land, and a line whose voltage is known. */
export const NothingToFlag = meta.story({
  args: {
    shapes: CONFIRMED.filter(({ id }) => id !== PLOT_3.id).map((shape) =>
      shape.obstacleType === "transmission-line"
        ? {
            ...shape,
            voltage: 132,
            voltageToCheck: undefined,
            statuses: undefined,
          }
        : { ...shape, overlaps: undefined },
    ),
    area: 45_600,
    sumOfPlotAreas: undefined,
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const [line] = args.shapes.filter(
      ({ obstacleType }) => obstacleType === "transmission-line",
    );
    await expect(
      c.queryByText(
        fill(words.fix.voltageAssumed.title, { name: line?.name ?? "" }),
      ),
    ).not.toBeInTheDocument();
  },
});
