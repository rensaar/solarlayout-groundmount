import type { ShapeFacts } from "@rensaar/ui";
import type { SiteShape } from "@rensaar/ui/map";
import type {
  Area,
  Length,
  ObstacleDescription,
  SiteImportOverview,
} from "@/domain/site";

// How the site screens show values: the brand book's map units, with Indian
// grouping. Units and formats only: the backend decides every figure.

const SQUARE_METRES_PER_HECTARE = 10_000;

const hectares = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const metres = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Land, such as a site or a plot: "112.4 ha". */
export function formatArea(area: Area): string {
  return `${hectares.format(area.value / SQUARE_METRES_PER_HECTARE)} ha`;
}

/** A length, such as an outer edge: "9,120 m". */
export function formatLength(length: Length): string {
  return `${metres.format(length.value)} m`;
}

/** The imports still in review, newest first: each is a draft to come back to. */
export function latestDrafts(
  imports: readonly SiteImportOverview[],
): SiteImportOverview[] {
  return imports
    .filter((it) => it.state === "draft")
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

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

/**
 * A shape's name and facts after a change in its details, as the API takes
 * them: the API replaces them all, so a fact the change leaves alone is sent
 * as it is, and one it sets to nothing is left out. Whether a fact fits the
 * obstacle's type is the backend's to say.
 */
export function descriptionOf(
  shape: SiteShape,
  change: ShapeFacts,
): { name: string; obstacle?: ObstacleDescription } {
  const now = { ...shape, ...change };
  const name = now.name;
  if (now.use !== "obstacle") return { name };
  const metres = (value: number | undefined) =>
    value === undefined ? undefined : { value, unit: "m" as const };
  const obstacle: ObstacleDescription = {
    type: now.obstacleType,
    height: metres(now.height),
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
    name,
    obstacle: Object.fromEntries(
      Object.entries(obstacle).filter(([, value]) => value !== undefined),
    ),
  };
}
