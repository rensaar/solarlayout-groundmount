import type { ReactNode } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { plural } from "../../../src/lib/words";
import {
  BoundaryStep,
  CheckStep,
  ChoiceStep,
  JoinPointsStep,
  ObstacleListStep,
} from "../../../src/site/import-wizard";
import { words } from "../../words";
import { POWER_LINE, PUMP_HOUSE } from "../site-map/site-demo";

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

/** What an obstacle lacks is on its row, which opens it. */
const open = fn();
export const Obstacles = meta.story({
  render: () => (
    <Panel>
      <ObstacleListStep
        words={words}
        title={obstacles.list.title}
        body={obstacles.list.body}
        obstacles={[
          { shape: PUMP_HOUSE, missing: ["no-height"] },
          { shape: POWER_LINE, missing: [] },
        ]}
        onOpen={open}
        onMore={fn()}
        onBack={fn()}
        onNext={fn()}
      />
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: new RegExp(`Pump house.*${obstacles.missing["no-height"]}`),
      }),
    );
    await expect(open).toHaveBeenLastCalledWith(PUMP_HOUSE.id);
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
        blockers={[{ kind: "no-height", count: 1 }]}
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
    await expect(
      c.getByRole("button", {
        name: plural(1, words.summary.blocker.noHeight),
      }),
    ).toBeVisible();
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
