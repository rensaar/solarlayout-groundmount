import { type ReactNode, useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import {
  BoundaryStep,
  CheckStep,
  ChoiceStep,
  JoinPointsStep,
  ObstacleGroupsStep,
} from "../../../src/site/import-wizard";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";

const { question, check, obstacles, back } = words.wizard;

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
  tags: ["in-dark"],
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("radio", { name: /Keep part B/ }));
    await expect(args.onLook).toHaveBeenLastCalledWith("b");
    await userEvent.click(c.getByRole("button", { name: "Keep part B" }));
    await expect(args.onAnswer).toHaveBeenLastCalledWith("b");
  },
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

/** A new file for a site that exists, with 1 outline cleared since. */
export const BoundaryAgain = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <BoundaryStep
        words={words}
        outlines={[
          {
            number: 1,
            name: "Block A",
            area: "186.4 ha",
            joinedFrom: 0,
            match: { name: "Block A", piece: false, shapeChanged: false },
          },
          {
            number: 2,
            name: "Block B north",
            area: "58.1 ha",
            joinedFrom: 0,
            match: { name: "Block B", piece: true, shapeChanged: true },
          },
        ]}
        chosen={[1]}
        onChosenChange={fn()}
        total="186.4 ha"
        revision={{ number: 1, note: "Revision 1 has 283.4 ha." }}
        accepted={false}
        rechecks
        onManually={fn()}
        onNext={fn()}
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
const open = fn();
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
            name: obstacles.groups.name["transmission-line"],
            note: words.wizard.boundary.match.same,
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
            name: obstacles.groups.name.road,
            note: words.wizard.boundary.match.same,
            obstacles: [{ id: "road", name: "Village road" }],
          },
        ]}
        cleared={["road"]}
        onClearedChange={clear}
        onOpen={open}
        onMore={fn()}
        onBack={fn()}
        onNext={fn()}
      />
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const lines = obstacles.groups.name["transmission-line"];
    await expect(
      c.getByRole("button", { name: plural(2, obstacles.keep) }),
    ).toBeVisible();
    await userEvent.click(
      c.getByRole("checkbox", { name: new RegExp(`^${lines}`) }),
    );
    await expect(clear).toHaveBeenLastCalledWith(["road", "tl-1", "tl-2"]);
    await userEvent.click(
      c.getByRole("button", { name: fill(words.list.expand, { name: lines }) }),
    );
    await userEvent.click(
      c.getByRole("button", {
        name: fill(obstacles.groups.open, { name: "TL-2" }),
      }),
    );
    await expect(open).toHaveBeenLastCalledWith("tl-2");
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
const openByHand = fn();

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
            name: obstacles.groups.name.road,
            note: words.wizard.boundary.match.same,
            obstacles: [{ id: "road", name: "Village road" }],
          },
        ]}
        cleared={[]}
        onClearedChange={fn()}
        onOpen={openByHand}
        onMore={fn()}
        onBack={fn()}
        onNext={fn()}
      />
    </Panel>
  );
}

/**
 * What was added by hand is above what the file has, and is removed 1 at a
 * time. The focus goes to the next one, and to the title after the last.
 */
export const ObstaclesAddedByHand = meta.story({
  tags: ["in-dark"],
  render: () => <KeptByHand />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const remove = (name: string) =>
      c.getByRole("button", { name: fill(words.edit.removeOne, { name }) });
    const goesOnWith = (count: number) =>
      expect(
        c.getByRole("button", { name: plural(count, obstacles.keep) }),
      ).toBeVisible();
    await goesOnWith(3);
    await userEvent.click(c.getByRole("button", { name: /^Tree 1/ }));
    await expect(openByHand).toHaveBeenLastCalledWith("9");
    await userEvent.click(remove("Tree 1"));
    await expect(remove("Tree 2")).toHaveFocus();
    await goesOnWith(2);
    await userEvent.click(remove("Tree 2"));
    await expect(
      c.getByRole("heading", { name: obstacles.again.title }),
    ).toHaveFocus();
    await expect(
      c.queryByRole("heading", { name: obstacles.byHand.title }),
    ).toBeNull();
    await goesOnWith(1);
  },
});

const undoRepair = fn();
/** Several repairs open as a list, each with its own Undo. A blocker stops Confirm. */
export const Check = meta.story({
  render: () => (
    <Panel>
      <CheckStep
        words={words}
        nextRevision={1}
        area="283.4 ha"
        counts={{ plots: 3, obstacles: 7, leftOut: 412 }}
        blockers={[{ kind: "no-type", count: 1 }]}
        notices={[
          { kind: "line-to-check", count: 1 },
          { kind: "left-out", count: 412 },
        ]}
        repairs={[
          {
            id: "1",
            text: "A gap of 12 m in the boundary of Block A was closed.",
          },
          {
            id: "2",
            text: "A gap of 3 m in the boundary of Block B was closed.",
          },
        ]}
        onNotice={fn()}
        onRepair={fn()}
        onUndoRepair={undoRepair}
        onBack={fn()}
        onConfirm={fn()}
      />
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("button", { name: check.confirm })).toBeDisabled();
    // The reason is a line of the step, and stands beside the button too.
    await expect(
      c.getAllByRole("button", {
        name: plural(1, words.summary.blocker.noType),
      }),
    ).toHaveLength(2);
    await userEvent.click(c.getByRole("button", { name: check.repairs.see }));
    const [, second] = c.getAllByRole("button", { name: check.repairs.undo });
    if (second) await userEvent.click(second);
    await expect(undoRepair).toHaveBeenLastCalledWith("2");
  },
});

/** What confirming does to a site that exists, and the 1 repair. */
export const CheckAgain = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <CheckStep
        words={words}
        nextRevision={2}
        area="271.0 ha"
        areaNote="Revision 1 has 283.4 ha."
        counts={{ plots: 4, obstacles: 7, leftOut: 409 }}
        changes={{ added: 1, corrected: 2, removed: 0, unchanged: 8 }}
        notices={[{ kind: "split-plot", count: 1 }]}
        repairs={[
          {
            id: "1",
            text: "A gap of 12 m in the boundary of Block A was closed.",
          },
        ]}
        onNotice={fn()}
        onRepair={fn()}
        onUndoRepair={fn()}
        onBack={fn()}
        onConfirm={fn()}
      />
    </Panel>
  ),
});

/** Obstacles that the names in a file suggest. They cannot be opened until they are accepted. */
export const SuggestedObstacles = meta.story({
  tags: ["!test"],
  render: () => (
    <Panel>
      <ObstacleGroupsStep
        words={words}
        title={obstacles.suggested.title}
        body={obstacles.suggested.body}
        action={obstacles.suggested.accept}
        groups={[
          {
            id: "transmission-line",
            name: obstacles.groups.name["transmission-line"],
            obstacles: [
              { id: "tl-1", name: "TL 220", note: "220 kV" },
              {
                id: "tl-2",
                name: "TL-1",
                missing: words.details.voltageNotKnown,
              },
            ],
          },
          {
            id: "water-body",
            name: obstacles.groups.name["water-body"],
            obstacles: [{ id: "pond", name: "Farm pond", note: "0.47 ha" }],
          },
        ]}
        cleared={[]}
        onClearedChange={fn()}
        onMore={fn()}
        onBack={fn()}
        onNext={fn()}
      />
    </Panel>
  ),
});
