import type { SiteShape } from "../site-map";

/** What every one of them has, "mixed" when they differ. */
export function shared<T>(
  shapes: readonly SiteShape[],
  read: (shape: SiteShape) => T,
): { value: T | undefined; mixed: boolean } {
  const [first, ...rest] = shapes.map(read);
  return rest.every((value) => value === first)
    ? { value: first, mixed: false }
    : { value: undefined, mixed: true };
}
