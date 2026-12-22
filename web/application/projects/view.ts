import type { Power } from "@/domain/project";

// How the project screens show and read values. Units and formats only: the
// backend decides what a value may be.

const WATTS_PER_MEGAWATT = 1_000_000;

/** People work in megawatts; the API in watts. */
export function megawatts(power: Power | undefined): number | undefined {
  return power === undefined ? undefined : power.value / WATTS_PER_MEGAWATT;
}

/** The power a figure in megawatts stands for, as the API takes it. */
export function powerOf(megawatts: number | undefined): Power | undefined {
  return megawatts === undefined
    ? undefined
    : { value: Math.round(megawatts * WATTS_PER_MEGAWATT), unit: "W" };
}

/** What the caller may do with a project, from the permissions the API sends. */
export interface ProjectRights {
  archive: boolean;
  restore: boolean;
  delete: boolean;
}

export function projectRights(permissions: readonly string[]): ProjectRights {
  return {
    archive: permissions.includes("project:archive"),
    restore: permissions.includes("project:restore"),
    delete: permissions.includes("project:delete"),
  };
}

const figures = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

/** "50 MW", "1,234.5 MW": Indian grouping, a space before the unit. */
export function formatMegawatts(power: Power, unit: string): string {
  return `${figures.format(megawatts(power) ?? 0)} ${unit}`;
}

// Dates as the voice writes them (12 Dec 2026), on the calendar of India,
// where the product's customers work.
const dates = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export function formatDate(timestamp: string): string {
  return dates.format(new Date(timestamp));
}

/** Fills {name} placeholders in a catalog string. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

/** A count in words, with # for the number: "3 points". */
export function plural(
  count: number,
  words: { one: string; many: string },
): string {
  return (count === 1 ? words.one : words.many).replace(
    "#",
    count.toLocaleString("en-IN"),
  );
}
