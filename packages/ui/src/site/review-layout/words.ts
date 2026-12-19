/** The part of the app's catalog that the review's layout shows. */
export interface ReviewLayoutWords {
  review: { panels: string; details: string; allShapes: string };
  sheet: { taller: string; shorter: string };
}

/** The part of the app's catalog that the review's bar shows. */
export interface ReviewBarWords {
  review: { toResolve: string; more: string };
}
