import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type { MapArea, Selection } from "@/domain/site";

/** A map area, with the shapes the API found in it. */
export interface Swept {
  area: MapArea;
  ids: readonly string[];
  /** The draft's version then. After a change the same area may take other shapes. */
  version: number;
}

/**
 * The selected shapes, as a change names them to the API: the map area or the
 * folder they are, so that thousands need no list, else each by its place.
 */
export function selectionOf(
  ids: readonly string[],
  shapes: readonly SiteShape[],
  version: number,
  swept?: Swept,
): Selection {
  if (swept && swept.version === version && same(ids, swept.ids))
    return { mapArea: swept.area };
  const folder = ids.length > 1 ? folderOf(ids, shapes) : undefined;
  return folder ? { folder } : { places: ids.map(Number) };
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

// The innermost folder that holds all of these and nothing else.
function folderOf(
  ids: readonly string[],
  shapes: readonly SiteShape[],
): string[] | undefined {
  const wanted = new Set(ids);
  const folders = shapes
    .filter((it) => wanted.has(it.id))
    .map((it) => it.folder ?? []);
  const path = folders.reduce((shared, folder) => {
    const end = shared.findIndex((name, i) => name !== folder[i]);
    return end === -1 ? shared : shared.slice(0, end);
  }, folders[0] ?? []);
  if (path.length === 0) return undefined;
  const held = shapes.filter((it) =>
    path.every((name, i) => it.folder?.[i] === name),
  );
  return held.length === wanted.size ? [...path] : undefined;
}
