import { formatFileSize } from "@rensaar/ui";
import type {
  EquipmentKind,
  InverterSpec,
  PvModuleSpec,
} from "@/domain/equipment";
import type en from "@/messages/en.json";
import { fill } from "@/application/projects/view";
import type { FieldProblem, ItemOutcome } from "./ports";

// How the catalog screens show a spec: the units people read on a
// datasheet, from the SI values the API sends. Units and formats only: the
// backend decides what a value may be.

type Words = (typeof en)["equipment"];

/** 1 row of a spec, as a description list shows it. */
export interface SpecRow {
  label: string;
  value: string;
  /** Words, not a figure: set as body text rather than as data. */
  text?: true;
}

const MILLI = 1000;
const PERCENT = 100;

const figure = (digits: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits });

/** "2,279 mm", "350 kW": Indian grouping, a space before the unit. */
export function formatFigure(value: number, unit: string, digits = 2): string {
  return `${figure(digits).format(value)} ${unit}`;
}

/** A fraction as a percentage: 0.2264 → "22.64%". */
export function formatPercent(fraction: number, digits = 2): string {
  return `${figure(digits).format(fraction * PERCENT)}%`;
}

/** A power in watts, or in kilowatts from 10 kW up, where inverters sit. */
export function formatPower(watts: number, u: Words["units"]): string {
  return watts >= 10 * MILLI
    ? formatFigure(watts / MILLI, u.kW)
    : formatFigure(watts, u.W);
}

export function pvModuleRows(spec: PvModuleSpec, w: Words): SpecRow[] {
  const u = w.units;
  const l = w.spec.pvModule;
  const technologies: Record<string, string> = w.technologies;
  const rows: (SpecRow | undefined)[] = [
    { label: l.manufacturer, value: spec.manufacturer, text: true },
    { label: l.model, value: spec.model, text: true },
    {
      label: l.technology,
      value: technologies[spec.technology] ?? spec.technology,
      text: true,
    },
    { label: l.cellsInSeries, value: String(spec.cellsInSeries) },
    { label: l.cellsInParallel, value: String(spec.cellsInParallel) },
    { label: l.nominalPower, value: formatPower(spec.nominalPower.value, u) },
    {
      label: l.shortCircuitCurrent,
      value: formatFigure(spec.shortCircuitCurrent.value, u.A),
    },
    {
      label: l.openCircuitVoltage,
      value: formatFigure(spec.openCircuitVoltage.value, u.V),
    },
    {
      label: l.maxPowerCurrent,
      value: formatFigure(spec.maxPowerCurrent.value, u.A),
    },
    {
      label: l.maxPowerVoltage,
      value: formatFigure(spec.maxPowerVoltage.value, u.V),
    },
    {
      label: l.shortCircuitCurrentCoefficient,
      value: formatFigure(
        spec.shortCircuitCurrentCoefficient.value * MILLI,
        u.mAPerC,
        2,
      ),
    },
    spec.openCircuitVoltageCoefficient && {
      label: l.openCircuitVoltageCoefficient,
      value: formatFigure(
        spec.openCircuitVoltageCoefficient.value * MILLI,
        u.mVPerC,
        1,
      ),
    },
    {
      label: l.maxPowerCoefficient,
      value: formatFigure(
        spec.maxPowerCoefficient.value * PERCENT,
        u.pctPerC,
        3,
      ),
    },
    spec.maxSystemVoltage && {
      label: l.maxSystemVoltage,
      value: formatFigure(spec.maxSystemVoltage.value, u.V, 0),
    },
    spec.bifaciality === undefined
      ? undefined
      : { label: l.bifaciality, value: formatPercent(spec.bifaciality, 0) },
    {
      label: l.size,
      value: `${figure(0).format(spec.length.value * MILLI)} × ${formatFigure(spec.width.value * MILLI, u.mm, 0)}`,
    },
    spec.weight && {
      label: l.weight,
      value: formatFigure(spec.weight.value, u.kg, 1),
    },
    { label: l.efficiency, value: formatPercent(spec.efficiency) },
  ];
  return rows.filter((r) => r !== undefined);
}

export function inverterRows(spec: InverterSpec, w: Words): SpecRow[] {
  const u = w.units;
  const l = w.spec.inverter;
  const rows: (SpecRow | undefined)[] = [
    { label: l.manufacturer, value: spec.manufacturer, text: true },
    { label: l.model, value: spec.model, text: true },
    {
      label: l.nominalAcPower,
      value: formatPower(spec.nominalAcPower.value, u),
    },
    { label: l.maxAcPower, value: formatPower(spec.maxAcPower.value, u) },
    {
      label: l.nominalAcVoltage,
      value: formatFigure(spec.nominalAcVoltage.value, u.V, 0),
    },
    {
      label: l.phases,
      value: spec.phases === 1 ? w.phases.single : w.phases.three,
      text: true,
    },
    {
      label: l.mppVoltage,
      value: `${figure(0).format(spec.minMppVoltage.value)} ${w.range} ${formatFigure(spec.maxMppVoltage.value, u.V, 0)}`,
    },
    {
      label: l.maxDcVoltage,
      value: formatFigure(spec.maxDcVoltage.value, u.V, 0),
    },
    { label: l.mpptCount, value: String(spec.mpptCount) },
    spec.inputCount === undefined
      ? undefined
      : { label: l.inputCount, value: String(spec.inputCount) },
    { label: l.maxEfficiency, value: formatPercent(spec.maxEfficiency) },
    spec.euroEfficiency === undefined
      ? undefined
      : { label: l.euroEfficiency, value: formatPercent(spec.euroEfficiency) },
    {
      label: l.transformer,
      value: w.transformers[spec.transformer],
      text: true,
    },
  ];
  return rows.filter((r) => r !== undefined);
}

/** The headline figure of an item in a list: a module's or inverter's power. */
export function ratingOf(
  kind: EquipmentKind,
  spec: PvModuleSpec | InverterSpec,
  u: Words["units"],
): string {
  return kind === "pv-modules"
    ? formatPower((spec as PvModuleSpec).nominalPower.value, u)
    : formatPower((spec as InverterSpec).nominalAcPower.value, u);
}

/** A change the backend refused, by why. */
export type FailedOutcome<S = unknown> = Exclude<ItemOutcome<S>, { ok: true }>;

/** The first broken rule, in the catalog's words: a file too large, mostly. */
export function fieldMessage(problems: FieldProblem[], w: Words): string {
  const tooLarge = problems.find((p) => p.code === "too-large");
  if (tooLarge)
    return fill(w.upload.tooLarge, {
      limit: formatFileSize(tooLarge.limit ?? 0),
    });
  return w.upload.notFound;
}

/**
 * What a person reads when the backend refuses a change, and what to do
 * next. `denied` differs by screen: an organisation's role, or staff.
 */
export function outcomeMessage(
  kind: EquipmentKind,
  outcome: FailedOutcome,
  w: Words,
  denied: string,
): string {
  const u = w.upload;
  switch (outcome.reason) {
    case "file": {
      const values = outcome.values.join(", ");
      switch (outcome.problem) {
        case "equipment-file-wrong-kind":
          return w.kinds[kind].wrongKind;
        case "equipment-file-incomplete":
          return fill(u.incomplete, { values });
        case "equipment-file-invalid":
          return fill(u.invalid, { values });
        case "equipment-file-not-found":
          return u.notFound;
      }
      break;
    }
    case "invalid":
      return fieldMessage(outcome.problems, w);
    case "archived":
      return u.archived;
    case "stale":
      return u.stale;
    case "denied":
      return denied;
  }
  return u.notFound;
}
