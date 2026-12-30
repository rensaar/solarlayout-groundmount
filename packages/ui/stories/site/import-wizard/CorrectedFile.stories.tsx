import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import {
  type ChangeGroupId,
  ChangesBar,
  ChangesStep,
  type ChangesStepProps,
  WizardLayout,
} from "../../../src/site/import-wizard";
import { atMobile } from "../../viewports";
import { words } from "../../words";
import { Example } from "../site-map/map-example";
import { LIMITS, PLOT_1, PLOT_2, PLOT_3 } from "../site-map/site-demo";

const { changes: say, check } = words.wizard;
const { type } = words.shape;

const MAP = [
  { ...PLOT_1, change: "corrected" as const },
  { ...PLOT_2, change: "unchanged" as const },
  { ...PLOT_3, change: "added" as const },
];

/** The page as the app makes it: the bar has the Save, and why it is off. */
function CorrectedFile({
  open: first,
  selectedIds: chosen,
  ...props
}: Omit<ChangesStepProps, "words" | "onOpenChange">) {
  const [open, setOpen] = useState<readonly ChangeGroupId[]>(first);
  const [selected, setSelected] = useState(chosen);
  const [covers, setCovers] = useState(true);
  return (
    <WizardLayout
      words={words}
      className="h-dvh"
      screen="changes"
      covers={covers}
      onCoversChange={setCovers}
      bar={
        <ChangesBar
          words={words}
          project="Rampura North"
          file="rampura-2027.kmz"
          onLeave={fn()}
          onDiscard={fn()}
          onSave={fn()}
          canSave={props.reason === undefined}
          reason={props.reason}
        />
      }
      map={
        <Example
          words={words}
          shapes={MAP}
          view="changes"
          selectedIds={[]}
          onSelectedIdsChange={fn()}
          className="h-full"
        />
      }
    >
      <ChangesStep
        {...props}
        words={words}
        open={open}
        onOpenChange={setOpen}
        selectedIds={selected}
        onSelect={(id) => {
          props.onSelect(id);
          setSelected(id === undefined ? [] : [id]);
        }}
      />
    </WizardLayout>
  );
}

const meta = preview.meta({
  title: "Site/Import wizard/Corrected file",
  component: CorrectedFile,
  args: {
    area: "283.1 ha",
    areaBefore: "286.4 ha",
    plotSetback: {
      setback: { distance: 8, from: "site", withoutOwn: 6 },
      limit: LIMITS.setback,
      onChange: fn(),
    },
    plotSetbackChange: fill(say.areas, { now: "8 m", before: "6 m" }),
    buildable: { area: 2_512_000, shown: false, onShownChange: fn() },
    fix: [],
    corrected: [
      {
        id: "a",
        name: "Block A",
        note: fill(say.areas, { now: "168.9 ha", before: "171.2 ha" }),
      },
      { id: "b", name: "TL 1", note: say.shape },
    ],
    added: [
      { id: "c", name: "Farm pond", note: type["water-body"], kept: true },
      { id: "d", name: "Polygon 0399", note: type.road, kept: true },
    ],
    removed: [{ id: "e", name: "Pump room" }],
    dropped: [{ id: "f", name: "Tree 1", note: words.shape.type.tree }],
    unchanged: [
      { id: "f", name: "Block B", note: words.shape.use.plot },
      {
        id: "g",
        name: "Temple",
        note: type.building,
        removable: true,
      },
    ],
    notices: [
      {
        id: "n",
        kind: "beside-plot",
        text: plural(2, say.beside),
        onClick: fn(),
      },
    ],
    repairs: [
      {
        id: "r",
        text: fill(check.repairs.gap, { name: "Block A", gap: "12 m" }),
      },
    ],
    open: [],
    selectedIds: [],
    onSelect: fn(),
    onFix: fn(),
    onKeep: fn(),
    onType: fn(),
    onRemove: fn(),
    onMatch: fn(),
    onRepair: fn(),
    onUndoRepair: fn(),
    onLand: fn(),
    onObstacles: fn(),
  },
});

const MATCH = {
  value: "a",
  shapes: [
    { id: "a", name: "Polygon 0001" },
    { id: "x", name: "Polygon 0007" },
  ],
};

/** Everything is closed, so the person sees the counts first. */
export const Card = meta.story({ tags: ["!test"] });

/** A corrected plot says both areas, and which shape it is matched with. */
export const Matched = meta.story({
  args: { open: ["corrected"], match: MATCH },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole("button", { name: /^Block A/ }));
    const choice = c.getByRole("combobox", { name: say.match.label });
    await expect(choice).toHaveValue("a");
    await userEvent.selectOptions(choice, "Polygon 0007");
    await expect(args.onMatch).toHaveBeenLastCalledWith("a", "x");
    await userEvent.selectOptions(choice, say.match.none);
    await expect(args.onMatch).toHaveBeenLastCalledWith("a", undefined);
  },
});

/** A shape without a type is asked for it in its own row. Save says why it is off. */
export const NoType = meta.story({
  args: {
    open: ["added"],
    reason: plural(1, say.reason["no-type"]),
    added: [
      { id: "c", name: "Farm pond", note: type["water-body"], kept: true },
      {
        id: "d",
        name: "Polygon 0399",
        kept: true,
        types: ["building", "road"],
      },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("button", { name: words.edit.save }),
    ).toBeDisabled();
    const choice = await c.findByRole("combobox", {
      name: fill(say.type.label, { name: "Polygon 0399" }),
    });
    await expect(choice).toHaveAccessibleDescription(say.type.missing);
    await userEvent.selectOptions(choice, type.road);
    await expect(args.onType).toHaveBeenLastCalledWith("d", "road");
    await userEvent.click(c.getByRole("checkbox", { name: "Farm pond" }));
    await expect(args.onKeep).toHaveBeenLastCalledWith("c", false);
  },
});

/** A setback larger than any default has a line, which leads to its field. That of all plots is on this screen. */
export const SetbackToCheck = meta.story({
  args: {
    open: ["information"],
    plotSetback: {
      setback: { distance: 68, from: "site", withoutOwn: 6, toCheck: true },
      limit: LIMITS.setback,
      onChange: fn(),
    },
    notices: [
      {
        id: "plot-setback",
        kind: "setback-to-check",
        text: check.notice.plotSetback,
        isPlotSetback: true,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const { of } = words.details.setback;
    await userEvent.click(
      await c.findByRole("button", { name: check.notice.plotSetback }),
    );
    await expect(c.getByRole("textbox", { name: of.site.label })).toHaveFocus();
  },
});

/** Back from an obstacle whose setback is to check, its line is in sight, also below a long list. */
export const BackFromSetbackToCheck = meta.story({
  args: {
    open: ["added", "information"],
    selectedIds: ["c"],
    added: [
      { id: "c", name: "Farm pond", note: type["water-body"], kept: true },
      ...Array.from({ length: 40 }, (_, i) => ({
        id: `road-${i}`,
        name: `Road ${i + 1}`,
        note: type.road,
        kept: true,
      })),
    ],
    notices: [
      {
        id: "setback-c",
        kind: "setback-to-check",
        text: `Farm pond · ${words.wizard.obstacles.missing.setback}`,
        shape: "c",
        onClick: fn(),
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const line = await within(canvasElement).findByRole("button", {
      name: new RegExp(words.wizard.obstacles.missing.setback),
    });
    const { left, top, width, height } = line.getBoundingClientRect();
    const there = document.elementFromPoint(left + width / 2, top + height / 2);
    await expect(line.contains(there)).toBe(true);
  },
});

/** What only the person can put right stands first. */
export const ToFix = meta.story({
  tags: ["!test"],
  args: {
    open: ["fix"],
    area: undefined,
    fix: [{ id: "a", name: "Block A" }],
    corrected: [],
    reason: plural(1, say.reason["open-defect"]),
  },
});

/** The same file again. */
export const NothingChanged = meta.story({
  tags: ["!test"],
  args: {
    area: "286.4 ha",
    corrected: [],
    added: [],
    removed: [],
    dropped: [],
    notices: [],
    repairs: [],
  },
});

/** The last step of a first import: nothing is before it, and the steps asked what to keep. */
export const FirstImport = meta.story({
  tags: ["!test"],
  args: {
    areaBefore: undefined,
    open: ["added"],
    corrected: [],
    removed: [],
    dropped: [],
    unchanged: [],
    added: [
      { id: "a", name: "Block A", note: words.shape.use.plot },
      { id: "c", name: "Farm pond", note: type["water-body"] },
      { id: "d", name: "Polygon 0399", types: ["building", "road"] },
    ],
    onKeep: undefined,
    onMatch: undefined,
    onLand: undefined,
    onObstacles: undefined,
  },
});

/** The row that had the focus goes with the change that it made: the title then has it. */
export const RowGoes = meta.story({
  args: { open: ["unchanged"] },
  render: function Page(args) {
    const [unchanged, setUnchanged] = useState(args.unchanged);
    return (
      <CorrectedFile
        {...args}
        unchanged={unchanged}
        onRemove={(id) => {
          setUnchanged(unchanged.filter((row) => row.id !== id));
        }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("button", {
        name: fill(words.edit.removeOne, { name: "Temple" }),
      }),
    );
    await waitFor(() =>
      expect(
        c.getByRole("heading", { level: 2, name: say.title }),
      ).toHaveFocus(),
    );
  },
});

/** On a phone the changes take the screen. The handle brings the map in view, and Redo is in the menu. */
export const OnAPhone = meta.story({
  globals: atMobile,
  args: { reason: plural(1, say.reason["no-type"]) },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await waitFor(() =>
      expect(c.queryByRole("region", { name: /map/i })).toBe(null),
    );
    await userEvent.click(c.getByRole("button", { name: words.sheet.shorter }));
    await expect(
      c.getByRole("button", { name: words.sheet.taller }),
    ).toBeVisible();
    await expect(
      screen.getByText(plural(1, say.reason["no-type"])),
    ).toBeVisible();
  },
});
