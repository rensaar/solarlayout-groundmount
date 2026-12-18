import type { LandFileProblem } from "./ports";

/** The SiteWords `fileProblem` keys: the words for a file the API refused. */
export type FileProblemKey =
  | "unreadable"
  | "noShapes"
  | "tooLarge"
  | "tooLargeUnpacked"
  | "hasEntities"
  | "wrongPositions";

// 1 key for each code, as the design system's SiteWords card maps them
// (3.40). The app never works out a rejection itself. land-file-not-found
// has no key: the upload the import names is gone, which the page reports
// as an error. A new code fails to compile until it is mapped here.
const KEYS: Record<LandFileProblem, FileProblemKey | undefined> = {
  "land-file-not-found": undefined,
  "land-file-unreadable": "unreadable",
  "land-file-has-entities": "hasEntities",
  "land-file-too-large": "tooLarge",
  "land-file-too-large-unpacked": "tooLargeUnpacked",
  "land-file-wrong-positions": "wrongPositions",
  "land-file-no-shape": "noShapes",
};

/** The SiteWords key for the API's problem code, or undefined when the design system has none. */
export function fileProblemKey(
  problem: LandFileProblem,
): FileProblemKey | undefined {
  return KEYS[problem];
}
