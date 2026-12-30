import {
  formatArea as areaText,
  formatLength as lengthText,
  formatSetback,
} from "@solarlayout/ui/site/size";
import { CONTACT_EMAIL } from "@/lib/company";
import { fill, plural } from "../projects/view";
import type {
  FactLimits,
  ShapeFacts,
} from "@solarlayout/ui/site/shape-details";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type { SiteRevision as RevisionShown } from "@solarlayout/ui/site/site-revisions";
import type {
  PassedOver,
  Area,
  BuildableAreaPreview,
  DraftFacts,
  FactLimit,
  GivenSetback,
  LineCurrent,
  ObstacleTypes,
  ShapeDescription,
  SiteSetback,
  Voltage,
  Geometry,
  Length,
  ObstacleDescription,
  ShapeGeometry,
  ShapeKind,
  SiteChange,
  SiteImport,
  SiteRevision,
  SiteRevisionSummary,
  SiteSuggestion,
  SuggestedOutline,
  ObstacleType,
  TooMuchLand,
} from "@/domain/site";

// How the site screens show values: the brand book's map units, with Indian
// grouping. Units and formats only: the backend decides every figure.

/** Land, such as a site or a plot: "112.4 ha", "210 m²". */
export const formatArea = (area: Area) => areaText(area.value);

/** A length, such as an outer edge: "9,120 m". */
export const formatLength = (length: Length) => lengthText(length.value);

/** Why shapes did not take a mark, 1 sentence for each cause. */
export const passedOverIn = (
  words: Record<PassedOver["cause"], Parameters<typeof plural>[1]>,
  passedOver: readonly PassedOver[],
) => passedOver.map((it) => plural(it.count, words[it.cause])).join(" ");

const SQUARE_METRES_PER_HECTARE = 10_000;
const hectares = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** What the messages about too much land say: the land as measured, the area limit as it was set, "10,000 ha", and whom to write to. */
export const tooMuchLandWords = ({ area, limit }: TooMuchLand) => ({
  area: formatArea(area),
  limit: `${hectares.format(limit.value / SQUARE_METRES_PER_HECTARE)} ha`,
  email: CONTACT_EMAIL,
});

const BYTES_PER_MEGABYTE = 1024 * 1024;
const megabytes = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/**
 * The land file limit in words, as the API's problems write it (Q52): a
 * megabyte of 1024 × 1024 bytes, so the 25 MB setting reads as 25 MB here too.
 */
export function formatLimit(bytes: number): string {
  return `${megabytes.format(bytes / BYTES_PER_MEGABYTE)} MB`;
}

const VOLTS_PER_KILOVOLT = 1000;

export const kilovolts = ({ value }: Voltage) => value / VOLTS_PER_KILOVOLT;

/** A line's voltage as engineers write it: "132 kV". */
export const formatVoltage = ({ value }: { value: number }) =>
  `${value / VOLTS_PER_KILOVOLT} kV`;

/** What the value boxes may take, each in the unit that its box shows: a voltage is in kilovolts. */
export function limitsOf({
  facts,
  setback,
  lineVoltages,
}: Omit<ObstacleTypes, "items">): FactLimits {
  const voltagesOf = (current: LineCurrent) => {
    const found = lineVoltages.find((it) => it.lineCurrent === current);
    if (found === undefined)
      throw new Error(`The API gives no voltages for ${current}`);
    return {
      standard: found.standard.map(kilovolts),
      assumed: found.assumed && kilovolts(found.assumed),
    };
  };
  const of = (fact: FactLimit["fact"], size = 1) => {
    const found = facts.find((it) => it.fact === fact);
    if (found?.lowest === undefined)
      throw new Error(`The API gives no lowest value for ${fact}`);
    return {
      required: found.required,
      lowest: found.lowest / size,
      lowestAllowed: found.lowestAllowed === true,
    };
  };
  return {
    height: of("height"),
    "canopy-width": of("canopy-width"),
    width: of("width"),
    "line-voltage": of("line-voltage", VOLTS_PER_KILOVOLT),
    // It always has 1: without the person's own, another applies.
    setback: { required: true, ...setback },
    voltages: { AC: voltagesOf("ac"), DC: voltagesOf("dc") },
  };
}

/** A setback as the panels show it, in metres. In a draft the API may ask [toCheck] it. */
export const setbackShown = (setback: SiteSetback, toCheck = false) => ({
  distance: setback.distance.value,
  from: setback.from,
  withoutOwn: setback.withoutOwn.value,
  toCheck,
});

/** A setback as the API takes it: without a distance, the one that was given is taken away. */
export const givenSetback = (distance: number | undefined): GivenSetback =>
  distance === undefined ? {} : { distance: { value: distance, unit: "m" } };

/**
 * A shape's name and facts after a change in its details, as the API takes
 * them: the API replaces them all, so a fact the change leaves alone is sent
 * as it is, and one it sets to nothing is left out. With a new type, only the
 * facts of the change are sent: the backend starts the others. It drops a fact
 * that the obstacle's type does not take. The setback is the exception: it
 * is sent only when the change is about it.
 */
export function descriptionOf(
  shape: SiteShape,
  change: ShapeFacts,
): ShapeDescription {
  const isNewType =
    change.obstacleType !== undefined &&
    change.obstacleType !== shape.obstacleType;
  const now: Omit<ShapeFacts, "setback"> & { name: string } = isNewType
    ? { use: shape.use, name: shape.name, ...change }
    : { ...shape, ...change };
  const about = {
    name: now.name,
    ...("setback" in change && { setback: givenSetback(change.setback) }),
  };
  if (now.use !== "obstacle") return about;
  const metres = (value: number | undefined) =>
    value === undefined ? undefined : { value, unit: "m" as const };
  const obstacle: ObstacleDescription = {
    type: now.obstacleType,
    height: metres(now.height),
    canopyWidth: metres(now.canopyWidth),
    width: metres(now.width),
    lineVoltage:
      now.voltage === undefined
        ? undefined
        : { value: now.voltage * VOLTS_PER_KILOVOLT, unit: "V" },
    lineCurrent:
      now.current === undefined
        ? undefined
        : now.current === "DC"
          ? "dc"
          : "ac",
  };
  return {
    ...about,
    obstacle: Object.fromEntries(
      Object.entries(obstacle).filter(([, value]) => value !== undefined),
    ),
  };
}

/** An obstacle's facts, as the map and the panels show them. */
export const obstacleFacts = (
  obstacle: Partial<ObstacleDescription> | undefined,
) =>
  ({
    obstacleType: obstacle?.type,
    height: obstacle?.height?.value,
    canopyWidth: obstacle?.canopyWidth?.value,
    width: obstacle?.width?.value,
    voltage:
      obstacle?.lineVoltage && obstacle.lineVoltage.value / VOLTS_PER_KILOVOLT,
    current:
      obstacle?.lineCurrent === "dc" ? "DC" : obstacle?.lineCurrent && "AC",
  }) satisfies Partial<SiteShape>;

/**
 * A confirmed revision's plots and obstacles, as the map and the summary
 * show them. Whether a line's voltage is still to check is the backend's to
 * say; this only marks it.
 */
export function siteShapes(
  revision: Pick<SiteRevision, "plots" | "obstacles">,
): SiteShape[] {
  const plots = revision.plots.map((plot): SiteShape => ({
    id: plot.id,
    name: plot.name,
    geometry: plot.geometry as SiteShape["geometry"],
    use: "plot",
    area: plot.area.value,
    perimeter: plot.perimeter.value,
    setback: setbackShown(plot.setback),
  }));
  const obstacles = revision.obstacles.map((obstacle): SiteShape => ({
    id: obstacle.id,
    name: obstacle.name,
    geometry: obstacle.geometry as SiteShape["geometry"],
    use: "obstacle",
    area: obstacle.area?.value,
    length: obstacle.length?.value,
    ...obstacleFacts(obstacle),
    heightGiven: obstacle.heightGiven,
    voltageToCheck: obstacle.voltageToCheck,
    assumedVoltage:
      obstacle.assumedVoltage && kilovolts(obstacle.assumedVoltage),
    setback: setbackShown(obstacle.setback),
    statuses: obstacle.voltageToCheck ? ["to-check"] : undefined,
  }));
  return [...plots, ...obstacles];
}

const accuracy = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/**
 * A site's revisions as its history shows them. A time is written in the
 * site's own time zone, so it reads as the people on the land see it. The
 * API names who made a revision by their user id only: the signed-in person
 * is named, or is [you] when their account has no name. Anyone else is [other].
 */
export function revisionsShown(
  revisions: readonly SiteRevisionSummary[],
  names: { me: { id: string; name?: string }; you: string; other: string },
): RevisionShown[] {
  return revisions.map(({ number, createdAt, timeZone, source }) => ({
    number,
    time: timeIn(createdAt, timeZone),
    by:
      source.addedBy === names.me.id ? names.me.name || names.you : names.other,
    file: source.file && {
      name: source.file.name,
      type: source.file.type.toUpperCase(),
      size: source.file.sizeBytes,
      coordinateSystem: source.coordinateSystem ?? "",
      accuracy:
        source.accuracy && `±${accuracy.format(source.accuracy.value)} m`,
      surveyed: source.surveyDate && dayOf(source.surveyDate),
    },
    editedFrom: source.editedFrom,
  }));
}

// "17 Dec 2026, 14:32", as the voice writes a time.
function timeIn(timestamp: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(new Date(timestamp));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((it) => it.type === type)?.value ?? "";
  return `${part("day")} ${part("month")} ${part("year")}, ${part("hour")}:${part("minute")}`;
}

// A day with no time, such as a survey's: "2 Dec 2026".
function dayOf(date: string): string {
  return timeIn(`${date}T00:00:00Z`, "UTC").split(",")[0] ?? date;
}

/** The buildable-area preview, for the map's layer and the summary's line. */
export function buildableShown(
  preview: Pick<BuildableAreaPreview, "area" | "shapes">,
) {
  return {
    areas: preview.shapes as SiteShape["geometry"][],
    area: preview.area.value,
    total: formatArea(preview.area),
  };
}

/** What a saved change did to the site: "1 obstacle removed · 2 plots or obstacles changed". */
export function savedChanges(
  changes: SiteImport["changes"],
  words: {
    kinds: Record<
      "added" | "removed" | "corrected",
      { one: string; many: string }
    > & { plotSetback: string };
    separator: string;
  },
): string {
  const { before, after } = changes?.plotSetback ?? {};
  return [
    ...(["added", "removed", "corrected"] as const)
      .map((kind) => [changes?.[kind] ?? 0, words.kinds[kind]] as const)
      .filter(([count]) => count > 0)
      .map(([count, kind]) => plural(count, kind)),
    ...(before && after
      ? [
          fill(words.kinds.plotSetback, {
            before: formatSetback(before.value),
            after: formatSetback(after.value),
          }),
        ]
      : []),
  ].join(words.separator);
}

/** A plot or obstacle of the current site, as a match names and draws it. */
export interface CurrentLand {
  name: string;
  use: "plot" | "obstacle";
  /** Of an obstacle. */
  type?: ObstacleType;
  kind: ShapeKind;
  geometry: Geometry;
}

/** What a change to a draft may change. */
export interface ReviewNow {
  import: SiteImport;
  facts: DraftFacts;
  /** What confirming does to each plot and obstacle, as groups and for the map's Changes view. Empty unless the draft `hasSteps`. */
  changes: SiteChange[];
  /** The outlines that may be the site's boundary, largest first. */
  outlines: SuggestedOutline[];
  /** Empty unless the draft `hasSteps`. */
  suggestion: SiteSuggestion;
}

/** Whether a draft has the steps of an import from a file. An edit of the site has none, and suggests nothing. */
export const hasSteps = (draft: SiteImport): boolean =>
  draft.progress !== undefined;

/**
 * Whether a draft's review compares it with the site: a new file over a site
 * does. An edit of the site shows what it changes by itself.
 */
export const comparesWithSite = (draft: SiteImport): boolean =>
  draft.startedFrom !== undefined && hasSteps(draft);

/** Whether a draft is a corrected file of the site's own land: it has 1 screen, what the file changes. */
export const isCorrectedFile = (draft: SiteImport): boolean =>
  draft.differentLand === false;

/** A draft under review: what never changes, and how it is now. */
export interface Review {
  now: ReviewNow;
  geometry: ShapeGeometry[];
  /** The plots and obstacles of the revision the draft started from, by their ID, for its matches. Empty unless it `comparesWithSite`. */
  land: Record<string, CurrentLand>;
  /** The revision that the draft started from, to compare with. */
  from?: { number: number; area: Area };
}

/** Whether a person with these permissions may change or remove a project's site. The API checks again. */
export const mayChangeSite = (permissions: readonly string[]) =>
  permissions.includes("site:manage");
