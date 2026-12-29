import { type ComponentProps, useState } from "react";
import { Button } from "@rensaar/ui";
import { expect, fn, mocked, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import { ObstacleFacts } from "../../../src/site/shape-details";
import type { SiteShape } from "../../../src/site/site-map";
import { words } from "../../words";
import {
  FACTS,
  LIMITS,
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
  factsTaken: FACTS,
  geometry: point(80, 400),
};

/** Keeps its own facts, as the page's draft does. */
function Example({
  shapes,
  onChange,
  ...props
}: ComponentProps<typeof ObstacleFacts>) {
  const [facts, setFacts] = useState<Partial<SiteShape>>({});
  const [first, ...rest] = shapes;
  return (
    <div className="grid w-canvas-inspector-width max-w-full gap-4 rounded-lg border p-4">
      <ObstacleFacts
        {...props}
        shapes={[
          { ...first, ...facts },
          ...rest.map((shape) => ({ ...shape, ...facts })),
        ]}
        onChange={(next) => {
          setFacts({ ...facts, ...next, setback: first.setback });
          return onChange(next);
        }}
      />
    </div>
  );
}

const meta = preview.meta({
  title: "Site/Obstacle facts",
  component: ObstacleFacts,
  subcomponents: {},
  args: { words, limits: LIMITS, shapes: [POWER_LINE], onChange: fn() },
  render: (args) => <Example {...args} />,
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
      c.queryByRole("combobox", { name: details.voltage.label }),
    ).not.toBeInTheDocument();
    const cleared = fill(details.cleared.voltage, { value: "132" });
    await expect(
      c.getByText(new RegExp(cleared.replace(/[()]/g, "\\$&"))),
    ).toBeVisible();
    // Neither type takes a height.
    await expect(
      c.queryByRole("textbox", { name: details.height }),
    ).not.toBeInTheDocument();

    await userEvent.click(c.getByRole("button", { name: details.undo }));
    await expect(type).toHaveValue("transmission-line");
    // 132 kV is a standard voltage for AC only.
    await expect(
      c.getByRole("textbox", { name: details.voltage.other }),
    ).toHaveValue("132");
    await expect(
      c.getByRole("radio", { name: details.currents.DC }),
    ).toBeChecked();
  },
});

const undoInBar = "Undo in the bar";

/** The page's own undo brings the type and its facts back, so nothing is cleared any more. */
export const TypeUndoneByThePage = meta.story({
  args: { shapes: [POWER_LINE] },
  render: function Page({ shapes: [line], ...args }) {
    const [type, setType] = useState(line.obstacleType);
    return (
      <>
        <Button onClick={() => setType(line.obstacleType)}>{undoInBar}</Button>
        <ObstacleFacts
          {...args}
          shapes={[{ ...line, obstacleType: type }]}
          onChange={(facts) => {
            setType(facts.obstacleType);
          }}
        />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const note = () => c.queryByRole("button", { name: details.undo });
    await userEvent.selectOptions(
      c.getByRole("combobox", { name: details.type }),
      shapeWords.type.canal,
    );
    await expect(note()).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: undoInBar }));
    await expect(note()).not.toBeInTheDocument();
  },
});

/** A voltage is chosen from the standard ones of the line's current. 132 kV and "not known" are 2 answers. */
export const ChoosingAVoltage = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const voltage = c.getByRole("combobox", { name: details.voltage.label });
    await userEvent.selectOptions(voltage, "132");
    await expect(args.onChange).toHaveBeenLastCalledWith({ voltage: 132 });
    await userEvent.selectOptions(
      voltage,
      fill(details.voltage.assumed, { value: "132 kV" }),
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({
      voltage: undefined,
    });
  },
});

/** A voltage that is not in the list is typed. It is taken a moment after the typing stops, once. */
export const TakenAsTyped = meta.story({
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.selectOptions(
      c.getByRole("combobox", { name: details.voltage.label }),
      details.voltage.another,
    );
    const voltage = c.getByRole("textbox", { name: details.voltage.other });
    await userEvent.type(voltage, "15");
    await userEvent.type(voltage, "0");
    await expect(args.onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(args.onChange).toHaveBeenCalled(), {
      timeout: 3_000,
    });
    await expect(await c.findByText(details.updated)).toBeInTheDocument();
    await expect(voltage).toHaveFocus();
    await userEvent.tab();
    await expect(mocked(args.onChange).mock.calls).toStrictEqual([
      [{ voltage: 150 }],
    ]);
  },
});

/** Stands for the undo in the top bar of the page. */
const UNDO_ALL = "Undo all";

const OWN = { distance: 20, from: "own", withoutOwn: 13.5 } as const;

/**
 * The API takes a line's own setback away with another voltage. A note says
 * so, and its Undo gives back both. A voltage that keeps it has no note.
 */
export const SetbackGoesWithTheVoltage = meta.story({
  args: { shapes: [{ ...POWER_LINE, setback: OWN }] },
  render: function Api({ shapes: [first], ...args }) {
    const [line, setLine] = useState(first);
    return (
      <>
        <ObstacleFacts
          {...args}
          shapes={[line]}
          onChange={(facts) => {
            const { setback, ...others } = facts;
            setLine({
              ...line,
              ...others,
              setback:
                setback !== undefined
                  ? { ...OWN, distance: setback }
                  : facts.voltage === 132
                    ? line.setback
                    : { distance: 17.5, from: "default", withoutOwn: 17.5 },
            });
            return args.onChange(facts);
          }}
        />
        <Button onClick={() => setLine(POWER_LINE)}>{UNDO_ALL}</Button>
      </>
    );
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const voltage = c.getByRole("combobox", { name: details.voltage.label });
    const undo = () => c.queryByRole("button", { name: details.undo });
    await userEvent.selectOptions(voltage, "132");
    await expect(undo()).not.toBeInTheDocument();
    await userEvent.selectOptions(voltage, "220");
    await expect(
      c.getByText(fill(details.setbackCleared, { value: "20" })),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: details.undo }));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      voltage: 132,
      current: "AC",
      setback: 20,
    });
    await expect(undo()).not.toBeInTheDocument();
  },
});

/** The undo of the page takes the setback away with no other voltage, so no note says so. */
export const UndoneOnThePage = SetbackGoesWithTheVoltage.extend({
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const voltage = c.getByRole("combobox", { name: details.voltage.label });
    await userEvent.selectOptions(voltage, "132");
    await userEvent.click(c.getByRole("button", { name: UNDO_ALL }));
    await expect(voltage).toHaveValue("not-known");
    await expect(
      c.queryByText(fill(details.setbackCleared, { value: "20" })),
    ).not.toBeInTheDocument();
  },
});

const closes = "Close";

/** What was typed is taken when its box closes before the moment is over. */
export const ClosedWhileTyping = meta.story({
  tags: ["!autodocs"],
  args: { shapes: [NEEM] },
  render: function Page(args) {
    const [isOpen, setOpen] = useState(true);
    return (
      <div onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
        {isOpen ? <ObstacleFacts {...args} /> : closes}
      </div>
    );
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const height = c.getByRole("textbox", { name: details.height });
    await userEvent.clear(height);
    await userEvent.type(height, "12{Escape}");
    await expect(c.getByText(closes)).toBeVisible();
    await expect(mocked(args.onChange).mock.calls).toStrictEqual([
      [{ height: 12 }],
    ]);
  },
});

/** A value that the API would refuse is not sent, and the box has the draft's again. */
export const OnlyWhatTheApiAllows = meta.story({
  tags: ["!autodocs"],
  args: {
    shapes: [
      {
        ...NEEM,
        canopyWidth: 5,
        factsTaken: [{ type: "tree", facts: ["height", "canopy-width"] }],
      },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const type = async (name: string, text: string) => {
      const box = c.getByRole("textbox", { name });
      await userEvent.clear(box);
      await userEvent.type(box, text);
      await userEvent.tab();
      return box;
    };
    await expect(await type(details.canopyWidth, "0")).toHaveValue("5");
    await expect(await type(details.height, "0")).toHaveValue("0");
    await expect(mocked(args.onChange).mock.calls).toStrictEqual([
      [{ height: 0 }],
    ]);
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
  },
});

/** Several at once: what they share, "Mixed" where they differ, and 1 change for them all. */
export const Several = meta.story({
  args: { shapes: [{ ...PUMP_HOUSE, height: 4, heightGiven: true }, NEEM] },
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
