import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import {
  type BoundaryOutline,
  BoundaryStep,
  StepPanel,
  WizardBar,
  type WizardBarProps,
  WizardLayout,
  type WizardLayoutProps,
  type WizardStep,
} from "../../../src/site/import-wizard";
import { atMobile } from "../../viewports";
import { words } from "../../words";
import { Example } from "../site-map/map-example";
import { PLOT_1, PLOT_2, PLOT_3 } from "../site-map/site-demo";

const { review, wizard } = words;
const { boundary, steps: say } = wizard;

/** Boundary is done, so Obstacles is where the import is. */
const STEPS: readonly WizardStep[] = [
  { id: "boundary", done: true, open: true },
  { id: "obstacles", done: false, open: true },
  { id: "check", done: false, open: false },
];

const OUTLINES: readonly BoundaryOutline[] = [
  { id: "1", name: "Block A", area: "186.4 ha" },
  { id: "2", name: "Block B", area: "92.7 ha" },
  { id: "3", name: "Outline 3", area: "4.3 ha" },
];

/** The layout with the bar of the steps. */
function Wizard({
  project,
  file,
  steps,
  current,
  onStep,
  onLeave,
  leaveLabel,
  onUndo,
  onRedo,
  onDiscard,
  primary,
  reason,
  ...props
}: Omit<WizardBarProps, "words"> & Omit<WizardLayoutProps, "bar" | "words">) {
  return (
    <WizardLayout
      {...props}
      words={words}
      bar={
        <WizardBar
          {...{
            words,
            project,
            file,
            steps,
            current,
            onStep,
            onLeave,
            leaveLabel,
          }}
          {...{ onUndo, onRedo, onDiscard, primary, reason }}
        />
      }
    />
  );
}

const meta = preview.meta({
  title: "Site/Import wizard",
  component: Wizard,
  args: {
    project: "Rampura North",
    file: "Example land.kmz",
    steps: STEPS.map((it) => ({ ...it, done: false })),
    current: "boundary",
    screen: "boundary",
    onStep: fn(),
    onLeave: fn(),
    leaveLabel: review.back,
    onDiscard: fn(),
    className: "h-dvh",
    map: (
      <Example
        words={words}
        shapes={[PLOT_1, PLOT_2, PLOT_3]}
        selectedIds={[]}
        onSelectedIdsChange={fn()}
        className="h-full"
      />
    ),
    children: null,
  },
  render: function Steps(args) {
    const [chosen, setChosen] = useState<readonly string[]>(["1", "2", "3"]);
    return (
      <Wizard
        {...args}
        primary={{
          label: boundary.next,
          disabled: chosen.length === 0,
          onClick: fn(),
        }}
      >
        <BoundaryStep
          words={words}
          outlines={OUTLINES}
          chosen={chosen}
          onTick={(id, isTicked) => {
            setChosen(
              isTicked ? [...chosen, id] : chosen.filter((it) => it !== id),
            );
          }}
          onLook={fn()}
          onManually={fn()}
        />
      </Wizard>
    );
  },
});

/** 1 question beside the map, and the steps over both. */
export const Card = meta.story({ tags: ["in-dark", "!test"] });

/** The focus goes to each new screen's title, so its main button is not pressed by mistake. */
export const GoingOn = meta.story({
  args: { steps: STEPS, onUndo: fn() },
  render: function Steps({ onStep, ...args }) {
    const [at, setAt] = useState<"boundary" | "obstacles">("obstacles");
    return (
      <Wizard
        {...args}
        current={at}
        screen={at}
        onStep={(id) => {
          onStep(id);
          setAt(id === "boundary" ? "boundary" : "obstacles");
        }}
      >
        <StepPanel
          title={say[at]}
          primary={{
            label: boundary.next,
            onClick: () => {
              setAt("obstacles");
            },
          }}
        />
      </Wizard>
    );
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("button", { name: new RegExp(`^${say.boundary}`) }),
    );
    await expect(args.onStep).toHaveBeenLastCalledWith("boundary");
    await waitFor(() =>
      expect(
        c.getByRole("heading", { level: 2, name: say.boundary }),
      ).toHaveFocus(),
    );
    await userEvent.click(c.getByRole("button", { name: wizard.undo }));
    await expect(args.onUndo).toHaveBeenCalledOnce();
    // Nothing is undone yet.
    await expect(c.getByRole("button", { name: wizard.redo })).toBeDisabled();
  },
});

/** Back at the first step, the later ones that are finished can still be chosen. */
export const GoneBack = meta.story({
  args: {
    steps: [
      { id: "boundary", done: true, open: true },
      { id: "obstacles", done: true, open: true },
      { id: "questions", done: true, open: true },
      { id: "check", done: false, open: true },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const bar = within(
      await within(canvasElement).findByRole("navigation", { name: say.label }),
    );
    for (const id of ["questions", "check"] as const) {
      await userEvent.click(
        bar.getByRole("button", { name: new RegExp(`^${say[id]}`) }),
      );
      await expect(args.onStep).toHaveBeenLastCalledWith(id);
    }
  },
});

/** On a phone the title opens the steps. A locked one cannot be opened. */
export const StepsOnAPhone = meta.story({
  globals: atMobile,
  args: { steps: STEPS, current: "obstacles", screen: "obstacles" },
  play: async ({ args, canvasElement }) => {
    const at = fill(say.at, { number: "2", count: "3" });
    await userEvent.click(
      await within(canvasElement).findByRole("button", {
        name: new RegExp(at),
      }),
    );
    const sheet = within(await screen.findByRole("dialog"));
    await expect(
      sheet.getByRole("button", { name: new RegExp(say.check) }),
    ).toBeDisabled();
    await userEvent.click(
      sheet.getByRole("button", { name: new RegExp(say.boundary) }),
    );
    await expect(args.onStep).toHaveBeenLastCalledWith("boundary");
  },
});

/** The bar goes on with the outlines that are ticked, so with none it is off. */
export const NoOutlineTicked = meta.story({
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const next = c.getByRole("button", { name: boundary.next });
    await expect(next).toBeEnabled();
    for (const box of c.getAllByRole("checkbox", { checked: true }))
      await userEvent.click(box);
    await expect(next).toBeDisabled();
  },
});
