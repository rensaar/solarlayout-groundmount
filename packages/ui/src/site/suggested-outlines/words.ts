import type { Plural } from "../../lib/words";

/** The part of the app's catalog that the suggested outlines show. */
export interface SuggestedOutlinesWords {
  outlines: {
    title: string;
    body: string;
    /** An outline the file gives no name. */
    unnamed: string;
    joined: Plural;
    accepted: string;
    /** The button that shows 1 on the map. */
    show: string;
    /** Accept, with nothing chosen, then with 1 or many. */
    accept: { none: string } & Plural;
  };
}
