import { type ComponentProps, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import { SiteSummary } from "../../../src/site/site-summary";
import { words } from "../../words";
import {
  PLOT_1,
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
  height: shape.height ?? 4,
  statuses: shape.voltageToCheck ? shape.statuses : undefined,
  ...(shape.id === PLOT_2.id
    ? { overlaps: [{ id: PLOT_3.id, name: PLOT_3.name, area: 4_000 }] }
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
    buildable: { area: 41_000, shown: false, onShownChange: fn() },
    onSelect: fn(),
    onClear: fn(),
    onShow: fn(),
    onEditFacts: fn(),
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

/** A plot's record comes first, with its folder, its holes and its overlaps. */
export const PlotSelected = meta.story({
  tags: ["in-dark"],
  args: { selectedIds: [PLOT_2.id] },
});

/** Clear and Escape give the focus to the row, which the record's own button takes away. */
export const ObstacleSelected = meta.story({
  args: { selectedIds: [PUMP_HOUSE.id] },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const row = () =>
      c.getByRole("button", { name: new RegExp(`^${PUMP_HOUSE.name}`) });
    const record = () =>
      c.queryByRole("region", { name: site.selected.obstacle });
    // Its group is open, so its row is there.
    await expect(row()).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(c.getByRole("button", { name: site.selected.clear }));
    await waitFor(() => expect(record()).toBeNull());
    await expect(row()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(record()).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(record()).toBeNull());
  },
});

/** Chosen on the map, the record scrolls into view. Chosen in the list, nothing moves. */
export const ChosenOnTheMap = meta.story({
  render: function OnTheMap(args) {
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    return (
      <div className="grid max-w-full justify-start gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedIds([PLOT_1.id]);
          }}
        >
          {PLOT_1.name}, {words.map.label.one}
        </button>
        <div
          data-testid="panel"
          tabIndex={0}
          role="group"
          aria-label={site.section.site}
          className="h-canvas-inspector-width w-canvas-inspector-width max-w-full overflow-y-auto border"
        >
          <SiteSummary
            {...args}
            selectedIds={selectedIds}
            onSelect={(id) => {
              setSelectedIds([id]);
            }}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const panel = c.getByTestId("panel");
    const top = () =>
      c
        .getByRole("region", { name: site.selected.plot })
        .getBoundingClientRect().top - panel.getBoundingClientRect().top;
    const inPanel = within(panel);

    const row = inPanel.getByRole("button", { name: PLOT_2.name });
    row.scrollIntoView({ block: "center" });
    await userEvent.click(row);
    await waitFor(() => expect(top()).toBeLessThan(0));

    await userEvent.click(
      c.getByRole("button", { name: new RegExp(`^${PLOT_1.name},`) }),
    );
    await waitFor(() => expect(top()).toBeGreaterThanOrEqual(0));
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
        fill(words.fix.voltageNotKnown.title, { name: line?.name ?? "" }),
      ),
    ).not.toBeInTheDocument();
  },
});
