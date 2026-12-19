import type { Plural } from "../../lib/words";
import type { ShapeUse } from "../site-map";
import type { MarkerKind } from "../site-map/map-data";

/** The words of 1 filter. */
export interface FilterWords {
  /** Its button or chip. */
  chip: string;
  found: Plural;
  empty: string;
  /** What it lists, in "No plots match …". */
  match: string;
}

/** The filters, by their names in the catalog. */
export type FilterKey =
  | "all"
  | "notMarked"
  | "plots"
  | "obstacles"
  | "leftOut"
  | "toResolve"
  | "openDefect"
  | "unansweredMatch"
  | "noType"
  | "noHeight"
  | "splitPlot"
  | "lineToCheck"
  | "joinedPlot"
  | "insidePlot"
  | "unmarkedOutside";

/** The part of the app's catalog that the list of shapes shows. */
export interface ShapeListWords {
  list: {
    label: string;
    find: string;
    filters: string;
    removeFilter: string;
    selectAll: string;
    /** A row's checkbox. */
    select: string;
    selectFolder: string;
    some: string;
    expand: string;
    collapse: string;
    search: {
      /** Every name found starts with the text. */
      starts: Record<"shape" | "point", Plural>;
      /** The text is somewhere in each name. */
      holds: Record<"shape" | "point", Plural>;
      none: { title: string; body: string; clear: string; showAll: string };
    };
    bulk: {
      label: string;
      selected: Plural;
      points: Plural;
      markAs: string;
      join: string;
      clear: string;
    };
  };
  filter: Record<FilterKey, FilterWords>;
  shape: {
    use: Record<ShapeUse, string>;
    flag: Record<MarkerKind, string>;
  };
  details: { plot: string; obstacle: string; leaveOut: string };
}
