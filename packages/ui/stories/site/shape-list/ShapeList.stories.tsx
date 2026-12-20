import { type ComponentProps, useState } from "react";
import { Button } from "@rensaar/ui";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { formatCount } from "../../../src/lib/count";
import { fill, plural } from "../../../src/lib/words";
import { ImportSummary } from "../../../src/site/import-summary";
import { type ShapeFilter, ShapeList } from "../../../src/site/shape-list";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";
import { manyShapes } from "../site-map/map-states";
import { point } from "../site-map/site-demo";
import { DRAFT, FOUND, READINESS } from "./draft-demo";

const { filter: filters, list, shape: shapeWords } = words;
const { flag, use } = shapeWords;
const TITLE = words.review.shapesTab;

/** A row's name: the shape, its use, then its flags. */
const rowName = (...parts: string[]) => parts.join(", ");
const folderName = (name: string, count: string) =>
  fill(list.label, { title: name, count });
const filterButton = (chip: string, count: number) =>
  `${chip} ${formatCount(count)}`;

/** Keeps its own selection and filter, as the review does. */
function Example({
  selectedIds: first,
  filter: firstFilter = "all",
  onSelectedIdsChange,
  ...props
}: ComponentProps<typeof ShapeList>) {
  const [selected, setSelected] = useState([...first]);
  const [filter, setFilter] = useState<ShapeFilter>(firstFilter);
  return (
    <div className="flex h-dialog-width-lg w-canvas-panel-width max-w-full">
      <ShapeList
        filteredIds={FOUND[filter]}
        {...props}
        filter={filter}
        onFilterChange={setFilter}
        selectedIds={selected}
        onSelectedIdsChange={(ids, many) => {
          setSelected(ids);
          onSelectedIdsChange(ids, many);
        }}
        className="flex-1"
      />
    </div>
  );
}

const meta = preview.meta({
  title: "Site/Shape list",
  component: ShapeList,
  args: {
    words,
    title: TITLE,
    shapes: DRAFT,
    readiness: READINESS,
    selectedIds: [],
    onSelectedIdsChange: fn(),
    onMark: fn(),
    onShow: fn(),
  },
  render: (args) => <Example {...args} />,
});

/** The file's folders, what each shape is for, and what needs attention. The keys move, fold, tick, select and mark. */
export const Draft = meta.story({
  tags: ["in-dark"],
  args: { selectedIds: ["plot-2"] },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const row = (name: string) => c.getByRole("treeitem", { name });
    const plot1 = rowName("Plot 1", use.plot, flag.repair);
    const plot2 = rowName("Plot 2", use.plot, flag.match);
    const plot3 = rowName("Plot 3", use.plot);

    row(plot2).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(row(plot1)).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(args.onShow).toHaveBeenLastCalledWith("plot-1");
    await expect(row(plot2)).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("o");
    await expect(args.onMark).toHaveBeenLastCalledWith(["plot-1"], "obstacle");
    await userEvent.keyboard("{ArrowDown} ");
    await waitFor(() =>
      expect(row(plot3)).toHaveAttribute("aria-selected", "true"),
    );
    await userEvent.keyboard("p");
    await expect(args.onMark).toHaveBeenLastCalledWith(
      ["plot-1", "plot-3"],
      "plot",
    );

    // Left goes to the folder, then folds it.
    await userEvent.keyboard("{ArrowLeft}");
    const folder = row(folderName("Boundaries", "4"));
    await waitFor(() => expect(folder).toHaveFocus());
    await expect(folder).toHaveAttribute("aria-checked", "mixed");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(folder).toHaveAttribute("aria-expanded", "false");
    await expect(
      c.queryByRole("treeitem", { name: plot3 }),
    ).not.toBeInTheDocument();
  },
});

/** A row opens its shape; its checkbox only selects it. The keyboard stays on the row. */
export const Checkboxes = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const box = (name: string) =>
      c.getByRole("checkbox", { name: fill(list.select, { name }) });
    const folder = c.getByRole("checkbox", {
      name: fill(list.selectFolder, { name: "Boundaries" }),
    });
    const user = userEvent.setup();

    // The space round the box is its label.
    await user.click(box("Plot 2").closest("label") ?? box("Plot 2"));
    await expect(args.onSelectedIdsChange).toHaveBeenCalledTimes(1);
    await expect(box("Plot 2")).toBeChecked();
    await expect(folder).toBePartiallyChecked();
    await expect(args.onShow).not.toHaveBeenCalled();
    await expect(c.getByRole("treeitem", { name: /^Plot 2,/ })).toHaveFocus();

    // With Shift, every shape from the last one used. The folder stays mixed.
    await user.keyboard("{Shift>}");
    await user.click(folder);
    await user.click(box("Plot 3"));
    await user.keyboard("{/Shift}");
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith(
      ["plot-2", "plot-1", "plot-3"],
      true,
    );
    await expect(folder).toBePartiallyChecked();

    // Then the whole folder, and nothing.
    await user.click(folder);
    await expect(folder).toBeChecked();
    await user.click(folder);
    await expect(folder).not.toBeChecked();
    await expect(box("Plot 2")).not.toBeChecked();
  },
});

/** With the import summary above it, as the review shows it. */
export const WithTheSummary = meta.story({
  args: {
    summary: (
      <ImportSummary
        words={words}
        compact
        shapes={DRAFT}
        readiness={READINESS}
        onFilter={fn()}
        onDiscard={fn()}
      />
    ),
  },
});

/** Several selected: the bar at the foot marks them all. */
export const Several = meta.story({
  args: { selectedIds: ["plot-1", "plot-3", "canal"] },
  play: async ({ args, canvasElement }) => {
    const bar = within(
      within(canvasElement).getByRole("region", { name: list.bulk.label }),
    );
    await userEvent.click(bar.getByRole("button", { name: list.bulk.markAs }));
    await userEvent.click(
      await screen.findByRole("menuitem", {
        name: new RegExp(`^${words.details.leaveOut}`),
      }),
    );
    await expect(args.onMark).toHaveBeenLastCalledWith(
      ["plot-1", "plot-3", "canal"],
      "left-out",
    );
    await userEvent.click(bar.getByRole("button", { name: list.bulk.clear }));
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith([], false);
  },
});

const POINTS: SiteShape[] = Array.from({ length: 140 }, (_, i) => ({
  id: `p${String(i)}`,
  name: `${i < 12 ? "BP" : "TP"}-${String(i < 12 ? i + 1 : i - 11).padStart(2, "0")}`,
  folder: ["Survey points"],
  use: "unmarked",
  joinable: true,
  geometry: point(i, i),
}));

/** The corner points of a plot, found by the start of their names and joined. */
export const JoiningPoints = meta.story({
  args: { shapes: POINTS, onJoin: fn(), fewestPointsToJoin: 3 },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByRole("searchbox", { name: list.find }), "bp-");
    await expect(
      c.getByText(fill(plural(12, list.search.starts.point), { text: "bp-" })),
    ).toBeVisible();
    await expect(
      c.getByRole("treeitem", {
        name: folderName(
          "Survey points",
          fill(list.some, { shown: "12", total: "140" }),
        ),
      }),
    ).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: fill(list.selectAll, { count: "12" }) }),
    );
    await userEvent.click(c.getByRole("button", { name: list.bulk.join }));
    await expect(args.onJoin).toHaveBeenCalledWith(
      POINTS.slice(0, 12).map((shape) => shape.id),
    );
  },
});

/** Answering a match: each row has its figure, and 1 cannot be chosen. */
export const Choosing = meta.story({
  args: {
    shapes: DRAFT.filter((shape) => shape.use === "plot"),
    pick: {
      prompt: fill(words.fix.choosingMatch.status, { name: "Plot 2" }),
      tagOf: (shape) =>
        shape.id === "plot-3"
          ? fill(words.review.fix.onlyLeftOut, { name: shape.name })
          : `${shape.name} · ${shape.id === "plot-2" ? "91%" : "0%"}`,
      canPick: (shape) => shape.id !== "plot-3",
      onPick: fn(),
      onCancel: fn(),
    },
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("treeitem", { name: /^Plot 3 / }));
    await expect(args.pick?.onPick).not.toHaveBeenCalled();
    // The map's tag has the name in it; the row shows the name once.
    await userEvent.click(
      c.getByRole("treeitem", { name: rowName("Plot 2 91%", use.plot) }),
    );
    await expect(args.pick?.onPick).toHaveBeenCalledWith("plot-2");
  },
});

/** 15,672 shapes: only the rows in view exist, and End still gets to the last. */
export const Thousands = meta.story({
  args: { shapes: manyShapes() },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const rows = () => c.getAllByRole("treeitem");
    await expect(rows().length).toBeLessThan(60);
    const last = args.shapes.at(-1)?.name ?? "";
    rows()[0]?.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(document.activeElement).toHaveTextContent(last));
    const panel = c.getByRole("region", { name: TITLE });
    await expect(
      document.activeElement?.getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(panel.getBoundingClientRect().bottom);
    await expect(rows().length).toBeLessThan(60);
  },
});

/** A filter that finds nothing says what that means, and a search offers a way back. */
export const NothingFound = meta.story({
  args: { shapes: DRAFT.filter((shape) => shape.use !== "left-out") },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const { none } = list.search;
    await userEvent.click(
      c.getByRole("radio", { name: filterButton(filters.leftOut.chip, 0) }),
    );
    await expect(c.getByText(filters.leftOut.empty)).toBeVisible();
    const search = c.getByRole("searchbox", { name: list.find });
    await userEvent.type(search, "Plot");
    await expect(
      c.getByText(
        fill(none.title, { filter: filters.leftOut.match, text: "Plot" }),
      ),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: none.showAll }));
    await expect(c.getByRole("treeitem", { name: /^Plot 2,/ })).toBeVisible();
    await expect(search).toHaveValue("");
    await expect(search).toHaveFocus();
  },
});

/** A line of the summary opens a narrower filter. Its chip leads back to To resolve. */
export const NarrowerFilter = meta.story({
  args: { filter: "open-defect" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("status")).toHaveTextContent(
      plural(2, filters.openDefect.found),
    );
    await expect(
      c.getByRole("radio", { name: filterButton(filters.toResolve.chip, 4) }),
    ).toBeChecked();
    await expect(c.getAllByRole("treeitem", { name: /^Tree / })).toHaveLength(
      2,
    );
    await userEvent.click(
      c.getByRole("button", {
        name: fill(list.removeFilter, { filter: filters.openDefect.chip }),
      }),
    );
    await expect(c.getByText(plural(4, filters.toResolve.found))).toBeVisible();
  },
});

/** The shapes inside 1 plot: the chip names the plot, and 1 button deals with the rest. */
export const InsideAPlot = meta.story({
  args: {
    filter: "inside-plot",
    filteredIds: ["tree-1", "tree-2"],
    insidePlot: { name: "Plot 2", count: 2 },
    filterAction: <Button size="sm">{words.review.leaveOutRest}</Button>,
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("button", {
        name: fill(list.removeFilter, {
          filter: fill(filters.insidePlot.chip, { plot: "Plot 2" }),
        }),
      }),
    ).toBeVisible();
    await expect(c.getByRole("status")).toHaveTextContent(
      plural(2, filters.insidePlot.found),
    );
    // The button stands clear of the count, also in a narrow panel.
    const count = c.getByRole("status").getBoundingClientRect();
    const button = c
      .getByRole("button", { name: words.review.leaveOutRest })
      .getBoundingClientRect();
    await expect(count.top).toBeGreaterThanOrEqual(button.bottom);
  },
});

/** The count comes at once; the rows wait for the API. */
export const Loading = meta.story({
  args: { filter: "to-resolve", filteredIds: undefined },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("radio", { name: filterButton(filters.toResolve.chip, 4) }),
    ).toBeChecked();
    await expect(c.queryAllByRole("treeitem")).toHaveLength(0);
    await expect(c.getByLabelText(filters.toResolve.chip)).toHaveAttribute(
      "aria-busy",
      "true",
    );
  },
});

/** Choosing several: a click ticks a row, and what is settled already cannot be ticked. */
export const ChoosingSeveral = meta.story({
  args: {
    title: words.wizard.choose.shapes,
    choosing: {
      noteOf: (shape) => (shape.id === "plot-2" ? "1.8 ha" : undefined),
      settledAs: (shape) => (shape.id === "plot-1" ? use.plot : undefined),
    },
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("treeitem", { name: "Plot 2, 1.8 ha" }));
    await userEvent.click(c.getByRole("treeitem", { name: "Plot 3" }));
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith(
      ["plot-2", "plot-3"],
      true,
    );
    await userEvent.click(
      c.getByRole("treeitem", { name: rowName("Plot 1", use.plot) }),
    );
    // Nor with its folder, which is full without it.
    await userEvent.click(
      c.getByRole("checkbox", {
        name: fill(list.selectFolder, { name: "Boundaries" }),
      }),
    );
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith(
      ["plot-2", "plot-3", "old-fence"],
      true,
    );
    await expect(
      c.getByRole("treeitem", { name: new RegExp("^Boundaries") }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      c.queryByRole("radiogroup", { name: list.filters }),
    ).not.toBeInTheDocument();
  },
});
