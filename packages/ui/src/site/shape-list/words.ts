import type { Plural } from "../../lib/words";

/** The part of the app's catalog that the list of shapes shows. */
export interface ShapeListWords {
  list: {
    label: string;
    find: string;
    empty: string;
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
      none: { title: string; body: string; clear: string };
    };
  };
}
