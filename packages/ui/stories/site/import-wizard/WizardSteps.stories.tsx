import { type ReactNode, useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import {
  BoundaryStep,
  ChoiceStep,
  JoinPointsStep,
  ObstacleGroupsStep,
} from "../../../src/site/import-wizard";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";

const { question, obstacles, back } = words.wizard;

const Panel = ({ children }: { children: ReactNode }) => (
  <div className="@container/review h-dialog-width-lg w-canvas-panel-width max-w-full">
    {children}
  </div>
);

const meta = preview.meta({
  title: "Site/Import wizard/Steps",
  component: ChoiceStep,
  args: {
    kicker: "1 of 2",
    title: "Farm pond crosses itself",
    body: "The boundary of Farm pond makes a loop. Choose the part to keep.",
    label: question.options,
    choices: [
      {
        id: "a",
        label: "Keep part A",
        detail: "0.45 ha, the larger part",
        action: "Keep part A",
      },
      {
        id: "b",
        label: "Keep part B",
        detail: "210 m²",
        action: "Keep part B",
      },
      {
        id: "out",
        label: "Leave Farm pond out",
        detail: "It will not be an obstacle",
        action: "Leave Farm pond out",
      },
    ],
    onAnswer: fn(),
    onLook: fn(),
    back: { label: back, onClick: fn() },
  },
  render: (args) => (
    <Panel>
      <ChoiceStep {...args} />
    </Panel>
  ),
});

/** The first answer is selected, and the main button says what the selected one does. */
export const Question = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("radio", { name: /Keep part B/ }));
    await expect(args.onLook).toHaveBeenLastCalledWith("b");
    await userEvent.click(c.getByRole("button", { name: "Keep part B" }));
    await expect(args.onAnswer).toHaveBeenLastCalledWith("b");
  },
});

/** An answer that was given already is selected, wherever it stands. */
export const AnsweredBefore = meta.story({
  args: { start: "b" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("radio", { name: /Keep part B/ })).toBeChecked();
  },
});

/** The answers are still read, which takes longer than a moment. */
export const Reading = meta.story({
  tags: ["!test"],
  args: { choices: undefined },
});

/** With 1 answer there is nothing to choose. */
export const OnlyLeaveOut = meta.story({
  tags: ["!test"],
  args: {
    title: "Orchard cannot be used",
    body: "A hole in it crosses its outer edge, and the shape cannot be repaired.",
    choices: [
      { id: "out", label: "Leave Orchard out", action: "Leave Orchard out" },
    ],
  },
});

/** Land that does not match the site, after its obstacles were checked once. */
export const DifferentLand = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <BoundaryStep
        words={words}
        outlines={[
          { id: "1", name: "Polygon 0001", area: "120.4 ha" },
          { id: "2", name: "Polygon 0002", area: "96.3 ha" },
          {
            id: "3",
            name: fill(words.outlines.unnamed, { number: "3" }),
            area: "66.4 ha",
          },
        ]}
        chosen={["1", "2"]}
        onTick={fn()}
        onLook={fn()}
        revision={3}
        rechecks
        onManually={fn()}
      />
    </Panel>
  ),
});

/** The ticked plots have more land together than a site can have. */
export const TooMuchLand = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <BoundaryStep
        words={words}
        outlines={[
          { id: "1", name: "District outline", area: "12,450.3 ha" },
          { id: "2", name: "North field", area: "96.3 ha" },
        ]}
        chosen={["1", "2"]}
        onTick={fn()}
        onLook={fn()}
        warning={{
          title: words.review.tooMuchLand.title,
          body: fill(words.review.tooMuchLand.body, {
            area: "12,546.6 ha",
            limit: "10,000 ha",
            email: "sales@solarlayout.app",
          }),
        }}
        onManually={fn()}
      />
    </Panel>
  ),
});

export const JoiningPoints = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <JoinPointsStep
        words={words}
        points={["BP-01", "BP-02", "BP-03", "BP-04"]}
        onJoin={fn()}
        onOther={fn()}
      />
    </Panel>
  ),
});

const clear = fn();
const look = fn();
/** The obstacles a new file has already, by type. Clearing a type clears each of its obstacles. */
export const ObstaclesAgain = meta.story({
  render: () => (
    <Panel>
      <ObstacleGroupsStep
        words={words}
        title={obstacles.again.title}
        body={fill(plural(3, obstacles.again.same), { revision: "1" })}
        groups={[
          {
            id: "transmission-line",
            name: words.edit.groups.lines,
            note: words.wizard.changes.groups.unchanged,
            obstacles: [
              { id: "tl-1", name: "TL-1", note: "1,742 m" },
              {
                id: "tl-2",
                name: "TL-2",
                missing: obstacles.missing.voltage,
              },
            ],
          },
          {
            id: "road",
            name: words.edit.groups.roads,
            note: words.wizard.changes.groups.unchanged,
            obstacles: [{ id: "road", name: "Village road" }],
          },
        ]}
        cleared={["road"]}
        onClearedChange={clear}
        onLook={look}
        onMore={fn()}
      />
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const lines = words.edit.groups.lines;
    await userEvent.click(
      c.getByRole("checkbox", { name: new RegExp(`^${lines}`) }),
    );
    await expect(clear).toHaveBeenLastCalledWith(["road", "tl-1", "tl-2"]);
    await userEvent.click(
      c.getByRole("button", { name: fill(words.list.expand, { name: lines }) }),
    );
    await userEvent.click(c.getByRole("button", { name: new RegExp("^TL-2") }));
    // A click on the name looks, and changes no tick.
    await expect(look).toHaveBeenLastCalledWith("tl-2");
    await expect(clear).toHaveBeenCalledOnce();
  },
});

const tree = (id: string, name: string): SiteShape => ({
  id,
  name,
  use: "obstacle",
  obstacleType: "tree",
  height: 10,
  canopyWidth: 5,
  geometry: { type: "Point", coordinates: [75, 25] },
});
const lookAtHand = fn();

function KeptByHand() {
  const [shapes, setShapes] = useState([
    tree("9", "Tree 1"),
    tree("10", "Tree 2"),
  ]);
  const { byHand } = obstacles;
  return (
    <Panel>
      <ObstacleGroupsStep
        words={words}
        title={obstacles.again.title}
        body={byHand.body}
        byHand={
          shapes.length > 0
            ? {
                shapes,
                onRemove: (id) => {
                  setShapes(shapes.filter((it) => it.id !== id));
                },
              }
            : undefined
        }
        leftOut={plural(1, shapes.length > 0 ? byHand.more : byHand.leftOut)}
        groups={[
          {
            id: "road",
            name: words.edit.groups.roads,
            note: words.wizard.changes.groups.unchanged,
            obstacles: [{ id: "road", name: "Village road" }],
          },
        ]}
        cleared={[]}
        onClearedChange={fn()}
        onLook={lookAtHand}
        onMore={fn()}
      />
    </Panel>
  );
}

/**
 * What was added by hand is above what the file has, and is removed 1 at a
 * time. The focus goes to the next one, and to the title after the last.
 */
export const ObstaclesAddedByHand = meta.story({
  render: () => <KeptByHand />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const remove = (name: string) =>
      c.getByRole("button", { name: fill(words.edit.removeOne, { name }) });
    await userEvent.click(c.getByRole("button", { name: /^Tree 1/ }));
    await expect(lookAtHand).toHaveBeenLastCalledWith("9");
    await userEvent.click(remove("Tree 1"));
    await expect(remove("Tree 2")).toHaveFocus();
    await userEvent.click(remove("Tree 2"));
    await expect(
      c.getByRole("heading", { name: obstacles.again.title }),
    ).toHaveFocus();
    await expect(
      c.queryByRole("heading", { name: obstacles.byHand.title }),
    ).toBeNull();
  },
});

/** Obstacles that the names in a file suggest. */
export const SuggestedObstacles = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <ObstacleGroupsStep
        words={words}
        title={obstacles.suggested.title}
        body={obstacles.suggested.body}
        groups={[
          {
            id: "transmission-line",
            name: words.edit.groups.lines,
            obstacles: [
              { id: "tl-1", name: "TL 220", note: "220 kV" },
              {
                id: "tl-2",
                name: "TL-1",
                missing: obstacles.missing.voltage,
              },
            ],
          },
          {
            id: "water-body",
            name: words.edit.groups.water,
            obstacles: [{ id: "pond", name: "Farm pond", note: "0.47 ha" }],
          },
        ]}
        cleared={[]}
        onClearedChange={fn()}
        onLook={fn()}
        onMore={fn()}
      />
    </Panel>
  ),
});
