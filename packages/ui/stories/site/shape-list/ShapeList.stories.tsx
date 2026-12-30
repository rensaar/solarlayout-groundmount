import { type ComponentProps, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import { ShapeList } from "../../../src/site/shape-list";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";
import { manyShapes } from "../site-map/map-states";
import { point, SITE } from "../site-map/site-demo";

const { list, shape: shapeWords } = words;
const { use } = shapeWords;
const TITLE = words.wizard.choose.shapes;

const folderName = (name: string, count: string) =>
  fill(list.label, { title: name, count });

/** Keeps its own selection, as a step of the import does. */
function Example({
  selectedIds: first,
  onSelectedIdsChange,
  onLook,
  ...props
}: ComponentProps<typeof ShapeList>) {
  const [selected, setSelected] = useState([...first]);
  const [lookedAt, setLookedAt] = useState<string>();
  return (
    <div className="flex h-dialog-width-lg w-canvas-panel-width max-w-full">
      <ShapeList
        {...props}
        selectedIds={selected}
        onSelectedIdsChange={(ids) => {
          setSelected(ids);
          onSelectedIdsChange(ids);
        }}
        lookedAtId={lookedAt}
        onLook={(id) => {
          setLookedAt(id);
          onLook(id);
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
    shapes: SITE,
    selectedIds: [],
    onSelectedIdsChange: fn(),
    noteOf: (shape) => (shape.id === "plot-2" ? "1.8 ha" : undefined),
    settledAs: (shape) => (shape.id === "plot-1" ? use.plot : undefined),
    onLook: fn(),
  },
  render: (args) => <Example {...args} />,
});

/** A row's box ticks its shape. A click on its name only looks at it. */
export const Choosing = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    // The folders are closed at first.
    const folder = c.getByRole("treeitem", { name: new RegExp("^Boundaries") });
    await expect(folder).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(folder);
    const plot = c.getByRole("treeitem", { name: "Plot 2, 1.8 ha" });
    await userEvent.click(plot);
    await expect(args.onLook).toHaveBeenLastCalledWith("plot-2");
    await expect(plot).toHaveAttribute("aria-current", "true");
    await expect(args.onSelectedIdsChange).not.toHaveBeenCalled();
    for (const name of ["Plot 2", "Plot 3"])
      await userEvent.click(
        c.getByRole("checkbox", { name: fill(list.select, { name }) }),
      );
    await expect(args.onLook).toHaveBeenCalledOnce();
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith([
      "plot-2",
      "plot-3",
    ]);
    await userEvent.click(
      c.getByRole("treeitem", { name: `Plot 1, ${use.plot}` }),
    );
    // What is settled has no box, and can still be looked at.
    await expect(args.onLook).toHaveBeenLastCalledWith("plot-1");
    // Nor with its folder, which is full without it.
    await userEvent.click(
      c.getByRole("checkbox", {
        name: fill(list.selectFolder, { name: "Boundaries" }),
      }),
    );
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith([
      "plot-2",
      "plot-3",
      "old-fence",
    ]);
    await expect(
      c.getByRole("treeitem", { name: new RegExp("^Boundaries") }),
    ).toHaveAttribute("aria-checked", "true");
  },
});

/** The arrow keys move and fold, Space ticks, Enter looks, and Shift with a click ticks a range. */
export const WithKeys = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const row = (name: string | RegExp) => c.getByRole("treeitem", { name });
    const folder = () => row(/^Boundaries/);
    const user = userEvent.setup();

    folder().focus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    await waitFor(() => expect(row(/^Plot 1/)).toHaveFocus());
    await user.keyboard("{ArrowDown} ");
    await expect(row(/^Plot 2/)).toHaveAttribute("aria-selected", "true");
    await expect(folder()).toHaveAttribute("aria-checked", "mixed");
    await expect(args.onLook).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    await expect(args.onLook).toHaveBeenLastCalledWith("plot-2");

    await user.keyboard("{Shift>}");
    await user.click(row(/^Old fence/));
    await user.keyboard("{/Shift}");
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith([
      "plot-2",
      "plot-3",
      "old-fence",
    ]);

    // Left goes to the folder, then folds it.
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(folder()).toHaveFocus());
    await user.keyboard("{ArrowLeft}");
    await expect(folder()).toHaveAttribute("aria-expanded", "false");
    await expect(
      c.queryByRole("treeitem", { name: /^Plot 3/ }),
    ).not.toBeInTheDocument();
  },
});

const POINTS: SiteShape[] = Array.from({ length: 140 }, (_, i) => ({
  id: `p${String(i)}`,
  name: `${i < 12 ? "BP" : "TP"}-${String(i < 12 ? i + 1 : i - 11).padStart(2, "0")}`,
  folder: ["Survey points"],
  use: "unmarked",
  geometry: point(i, i),
}));

/** The corner points of a plot, found by the start of their names and selected at once. */
export const Searching = meta.story({
  args: { shapes: POINTS },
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
    await expect(args.onSelectedIdsChange).toHaveBeenLastCalledWith(
      POINTS.slice(0, 12).map((shape) => shape.id),
    );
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

/** A search that finds nothing offers a way back. */
export const NothingFound = meta.story({
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const { none } = list.search;
    const search = c.getByRole("searchbox", { name: list.find });
    await userEvent.type(search, "Zebra");
    await expect(
      c.getByText(fill(none.title, { text: "Zebra" })),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: none.clear }));
    await expect(
      c.getByRole("treeitem", { name: new RegExp("^Boundaries") }),
    ).toBeVisible();
    await expect(search).toHaveValue("");
    await expect(search).toHaveFocus();
  },
});
