import type { DraftFacts, SiteImport } from "@/domain/site";

/**
 * The facts of a draft after a change, from those before it and what its
 * answer says is different. Undefined when the facts are of another version
 * than the change was made from, or when the answer does not say: every fact
 * is then read again. A shape that did not change stays the same object.
 */
export function factsAfter(
  before: DraftFacts,
  { version, changed }: SiteImport,
): DraftFacts | undefined {
  if (changed?.fromVersion !== before.version) return undefined;
  const other = new Set(changed.takenAway);
  for (const { place } of changed.shapes) other.add(place);
  const now = <T extends { place: number }>(was: T[], is: T[]) =>
    [...was.filter((it) => !other.has(it.place)), ...is].sort(
      (a, b) => a.place - b.place,
    );
  return {
    version,
    shapes: now(before.shapes, changed.shapes),
    madeGeometry: now(before.madeGeometry, changed.madeGeometry),
  };
}
