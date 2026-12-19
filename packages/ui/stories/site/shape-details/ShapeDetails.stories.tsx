import { type ComponentProps, useState } from "react";
import { expect, fn, mocked, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import {
  ChoosingMatch,
  CrossingBoundary,
  JoinedPlot,
  OpenBoundary,
  OtherDefect,
  ProposedMatch,
  RepairDone,
  ShapeDetails,
} from "../../../src/site/shape-details";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";
import {
  at,
  CANAL,
  OPEN_BOUNDARY,
  PLOT_2,
  PLOT_3,
  point,
  POWER_LINE,
  PUMP_HOUSE,
} from "../site-map/site-demo";

const { details, fix, shape: shapeWords } = words;

const NEEM: SiteShape = {
  id: "neem",
  name: "Neem",
  folder: ["Obstacles"],
  use: "obstacle",
  obstacleType: "tree",
  height: 9,
  geometry: point(80, 400),
};

/** Keeps its own facts, as the page's draft does. */
function Example({
  shapes,
  onChange,
  ...props
}: ComponentProps<typeof ShapeDetails>) {
  const [own, setOwn] = useState(shapes);
  return (
    <ShapeDetails
      {...props}
      shapes={own}
      onChange={(facts) => {
        setOwn(own.map((shape) => ({ ...shape, ...facts })));
        onChange(facts);
      }}
      className="w-canvas-inspector-width max-w-full rounded-lg border"
    />
  );
}

const meta = preview.meta({
  title: "Site/Shape details",
  component: ShapeDetails,
  subcomponents: {
    OpenBoundary,
    CrossingBoundary,
    RepairDone,
    ProposedMatch,
    ChoosingMatch,
    JoinedPlot,
    OtherDefect,
  },
  args: { words, shapes: [PLOT_2], onChange: fn(), onShow: fn() },
  render: (args) => <Example {...args} />,
});

/** A plot that may be one the site has already. A new name is kept once it is finished. */
export const Plot = meta.story({
  tags: ["in-dark"],
  args: {
    shapes: [
      {
        ...PLOT_2,
        areaInFile: "1.74 ha",
        overlaps: [{ id: PLOT_3.id, name: PLOT_3.name, area: 4_000 }],
      },
    ],
    problems: (
      <ProposedMatch
        words={words}
        current="Plot 2"
        overlap={0.92}
        onConfirm={fn()}
        onChooseAnother={fn()}
        onMarkAsNew={fn()}
      />
    ),
  },
  play: async ({ args, canvasElement }) => {
    const name = within(canvasElement).getByRole("textbox", {
      name: details.name,
    });
    await userEvent.clear(name);
    await userEvent.type(name, "North field");
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenLastCalledWith({
      name: "North field",
    });
    // An empty name is no name: the old one comes back.
    await userEvent.clear(name);
    await userEvent.tab();
    await expect(name).toHaveValue("North field");
    await expect(args.onChange).toHaveBeenCalledTimes(1);
  },
});

/** A change of type clears what no longer applies, says so, and can be undone. */
export const ChangingTheType = meta.story({
  args: {
    shapes: [
      { ...POWER_LINE, voltage: 132, current: "DC", voltageToCheck: undefined },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const type = c.getByRole("combobox", { name: details.type });
    await userEvent.selectOptions(type, shapeWords.type.canal);
    // The API clears the facts that the new type does not take.
    await expect(mocked(args.onChange).mock.lastCall).toStrictEqual([
      { obstacleType: "canal" },
    ]);
    await expect(
      c.queryByRole("textbox", { name: details.voltage }),
    ).not.toBeInTheDocument();
    const cleared = fill(details.cleared.voltage, { value: "132" });
    await expect(
      c.getByText(new RegExp(cleared.replace(/[()]/g, "\\$&"))),
    ).toBeVisible();
    await expect(c.getByRole("textbox", { name: details.height })).toHaveValue(
      "28",
    );

    await userEvent.click(c.getByRole("button", { name: details.undo }));
    await expect(type).toHaveValue("transmission-line");
    await expect(c.getByRole("textbox", { name: details.voltage })).toHaveValue(
      "132",
    );
    await expect(
      c.getByRole("radio", { name: details.currents.DC }),
    ).toBeChecked();
  },
});

/** The voltage can be typed once it is said to be known. */
export const VoltageNotKnown = meta.story({
  args: { shapes: [POWER_LINE] },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const voltage = c.getByRole("textbox", { name: details.voltage });
    const notKnown = c.getByRole("checkbox", {
      name: details.voltageNotKnown,
    });
    await expect(voltage).toBeDisabled();
    await userEvent.click(notKnown);
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.type(voltage, "220{Enter}");
    await expect(args.onChange).toHaveBeenLastCalledWith({ voltage: 220 });
    await userEvent.click(notKnown);
    await expect(args.onChange).toHaveBeenLastCalledWith({
      voltage: undefined,
    });
  },
});

/** A voltage above the highest of its kind in the table is to check too, and is not called unknown. */
export const VoltageAboveTable = meta.story({
  args: {
    shapes: [
      {
        ...POWER_LINE,
        name: "North line",
        voltage: 1_500,
        voltageToCheck: "above-table",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByText(fill(fix.voltageAboveTable.title, { name: "North line" })),
    ).toBeVisible();
    await expect(
      c.getByRole("checkbox", { name: details.voltageNotKnown }),
    ).not.toBeChecked();
  },
});

/** A plot with an open boundary has no measured area: only its file's, which says so. */
export const AreaInTheFileOnly = meta.story({
  args: {
    shapes: [
      {
        ...OPEN_BOUNDARY,
        use: "plot",
        length: undefined,
        areaInFile: "0.31 ha",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getAllByRole("term").map((term) => term.textContent),
    ).toEqual([details.areaInFile]);
  },
});

/** A line the file draws in parts is 1 line, with 1 length. */
export const LineInParts = meta.story({
  args: {
    shapes: [
      {
        ...CANAL,
        width: 6,
        length: 132,
        geometry: {
          type: "MultiLineString",
          coordinates: [
            [at(0, 0), at(100, 0)],
            [at(200, 0), at(300, 0)],
          ],
        },
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const said = fill(details.lineParts.many.replace("#", "2"), {
      length: "132 m",
    });
    await expect(
      within(canvasElement).getByText(new RegExp(said)),
    ).toBeVisible();
  },
});

/** An open boundary, with the edge that closes it previewed on the map, and a repair that can be undone. */
export const OpenAndRepaired = meta.story({
  args: {
    shapes: [OPEN_BOUNDARY],
    problems: (
      <>
        <OpenBoundary
          words={words}
          gap={140}
          limit={100}
          onShow={fn()}
          onClose={fn()}
          onLeaveOut={fn()}
        />
        <RepairDone
          words={words}
          repair={{ kind: "loop", area: 0.6 }}
          onShow={fn()}
          onUndo={fn()}
        />
      </>
    ),
  },
});

/** Each repair was undone: the words say so, and the fix is offered again. */
export const RepairsUndone = meta.story({
  tags: ["!test"],
  args: {
    shapes: [OPEN_BOUNDARY],
    problems: (
      <>
        <OpenBoundary
          words={words}
          gap={0.4}
          limit={100}
          undone
          onShow={fn()}
          onClose={fn()}
          onLeaveOut={fn()}
        />
        <CrossingBoundary
          words={words}
          parts={[
            { id: "a", letter: "A", area: 124_000 },
            { id: "b", letter: "B", area: 0.6 },
          ]}
          limit={1}
          undone
          onShow={fn()}
          onKeep={fn()}
          onLeaveOut={fn()}
        />
        <OtherDefect
          words={words}
          reason="hole-cut-undone"
          onShow={fn()}
          onLeaveOut={fn()}
        />
      </>
    ),
  },
});

const onPreview = fn<(on: boolean) => void>();

/** The closing edge is previewed while its button is pointed at or focused. */
export const PreviewingTheEdge = meta.story({
  args: {
    shapes: [OPEN_BOUNDARY],
    problems: (
      <OpenBoundary
        words={words}
        gap={140}
        limit={100}
        onPreview={onPreview}
        onClose={fn()}
        onLeaveOut={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    within(canvasElement)
      .getByRole("button", { name: fix.openBoundary.action })
      .focus();
    await expect(onPreview).toHaveBeenLastCalledWith(true);
    await userEvent.tab();
    await expect(onPreview).toHaveBeenLastCalledWith(false);
  },
});

const onKeep = fn<(id: string) => void>();

/** A boundary that crosses itself: the larger part is chosen first. */
export const KeepingAPart = meta.story({
  args: {
    shapes: [{ ...PLOT_3, statuses: ["defect"] }],
    problems: (
      <CrossingBoundary
        words={words}
        parts={[
          { id: "a", letter: "A", area: 16_000 },
          { id: "b", letter: "B", area: 124_000 },
        ]}
        limit={1}
        onShow={fn()}
        onKeep={onKeep}
        onLeaveOut={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const keep = (part: string) =>
      c.getByRole("button", { name: fill(fix.crossing.action, { part }) });
    await userEvent.click(keep("B"));
    await expect(onKeep).toHaveBeenLastCalledWith("b");
    await userEvent.click(c.getByRole("radio", { name: /1\.6 ha/ }));
    await userEvent.click(keep("A"));
    await expect(onKeep).toHaveBeenLastCalledWith("a");
  },
});

/** A plot joined from points, until someone accepts it. */
export const Joined = meta.story({
  args: {
    shapes: [
      {
        ...PLOT_3,
        name: "Joined plot",
        statuses: ["to-check"],
        joinedFrom: Array.from({ length: 12 }, (_, i) => `bp-${String(i)}`),
      },
    ],
    problems: (
      <JoinedPlot
        words={words}
        first="BP-01"
        last="BP-12"
        closing={84}
        onAccept={fn()}
        onChangePoints={fn()}
        onLeaveOut={fn()}
      />
    ),
  },
});

/** A defect that cannot be repaired here: the reason, and Leave out as the only way on. */
export const CannotBeFixed = meta.story({
  args: {
    shapes: [{ ...PLOT_3, statuses: ["defect"] }],
    marks: [],
    problems: (
      <OtherDefect
        words={words}
        reason="loop-in-a-hole"
        limit={1}
        onShow={fn()}
        onLeaveOut={fn()}
      />
    ),
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("radio", { name: details.plot })).toBeDisabled();
    await expect(
      c.getByRole("radio", { name: details.obstacle }),
    ).toBeDisabled();
    await userEvent.click(c.getByRole("radio", { name: details.leaveOut }));
    await expect(args.onChange).toHaveBeenLastCalledWith({ use: "left-out" });
  },
});

/** A hole whose edge encloses no area: the API sends no limit, so none is named. */
export const HoleWithNoArea = meta.story({
  args: {
    shapes: [{ ...PLOT_3, statuses: ["defect"] }],
    marks: [],
    problems: (
      <OtherDefect
        words={words}
        reason="loop-in-a-hole"
        onShow={fn()}
        onLeaveOut={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(fix.other.loopInAHole.noArea.body),
    ).toBeVisible();
  },
});

/** A point cannot be a plot: Plot stays shown, turned off, with the API's reason. */
export const MarkOff = meta.story({
  args: {
    shapes: [{ ...NEEM, use: "unmarked" }],
    marks: ["obstacle"],
    markOff: "pointNotPlot",
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const plot = c.getByRole("radio", { name: details.plot });
    await expect(plot).toBeDisabled();
    await expect(plot).toHaveAccessibleDescription(
      details.markOff.pointNotPlot,
    );
    const obstacle = c.getByRole("radio", { name: details.obstacle });
    await expect(obstacle).toBeEnabled();
    await expect(obstacle).not.toHaveAccessibleDescription();
  },
});

/** A line or a point is matched by its distance, with 1 decimal. */
export const MatchByDistance = meta.story({
  args: {
    shapes: [POWER_LINE],
    problems: (
      <ProposedMatch
        words={words}
        current="132 kV line"
        distance={3.24}
        onConfirm={fn()}
        onChooseAnother={fn()}
        onMarkAsNew={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        fill(fix.proposedMatch.bodyDistance, {
          name: "132 kV line",
          distance: "3.2 m",
        }),
      ),
    ).toBeVisible();
  },
});

/** Another shape is being chosen for the match. */
export const Choosing = meta.story({
  args: {
    problems: <ChoosingMatch words={words} current="Plot 2" onCancel={fn()} />,
  },
});

/** Several selected: what they share, "Mixed" where they differ, and 1 change for them all. */
export const Several = meta.story({
  args: { shapes: [{ ...PUMP_HOUSE, height: 4 }, NEEM] },
  play: async ({ args, canvasElement }) => {
    const height = within(canvasElement).getByRole("textbox", {
      name: details.height,
    });
    await expect(height).toHaveAttribute("placeholder", details.mixed);
    await userEvent.type(height, "10{Enter}");
    await expect(args.onChange).toHaveBeenLastCalledWith({ height: 10 });
    await expect(height).toHaveValue("10");
  },
});

/** Nothing selected. */
export const Nothing = meta.story({ args: { shapes: [] } });
