import { statusesOf } from "../site-map/map-data";
import type { SiteShape } from "../site-map";

/** A folder of the file, or the top of it. */
interface Folder {
  key: string;
  name: string;
  /** Made of the shapes in the file, such as an outline joined from lines. Only the top has them. */
  made?: readonly SiteShape[];
  folders: Map<string, Folder>;
  shapes: SiteShape[];
}

interface RowBase {
  /** Unique in the list. A shape's own id, or its folder's path. */
  key: string;
  depth: number;
  /** The folder it is in. */
  parent: string | undefined;
  position: number;
  of: number;
}

export interface FolderRow extends RowBase {
  kind: "folder";
  name: string;
  open: boolean;
  /** Every shape in it that the list shows, at any depth. */
  ids: string[];
}

export interface ShapeRow extends RowBase {
  kind: "shape";
  shape: SiteShape;
}

export type ListRow = FolderRow | ShapeRow;

// A shape's id never starts with this, and a folder's name may hold anything.
const keyOf = (path: readonly string[]) => `folder:${JSON.stringify(path)}`;

/** The folders a shape is in, as keys, outermost first. */
export const foldersOf = (shape: SiteShape): string[] =>
  (shape.folder ?? []).map((_, i) =>
    keyOf((shape.folder ?? []).slice(0, i + 1)),
  );

const urgent = (shape: SiteShape) => statusesOf(shape).includes("defect");

/**
 * The file's own folders, each before its shapes, and the shapes to deal with
 * first. Those that are [made] of others are in no folder, and before them all.
 */
export function treeOf(
  shapes: readonly SiteShape[],
  made: readonly SiteShape[] = [],
): Folder {
  const top: Folder = {
    key: "",
    name: "",
    made,
    folders: new Map(),
    shapes: [],
  };
  for (const shape of shapes) {
    let at = top;
    const path = shape.folder ?? [];
    path.forEach((name, i) => {
      let next = at.folders.get(name);
      if (!next) {
        next = {
          key: keyOf(path.slice(0, i + 1)),
          name,
          folders: new Map(),
          shapes: [],
        };
        at.folders.set(name, next);
      }
      at = next;
    });
    at.shapes.push(shape);
  }
  return top;
}

/** Every row the open folders show, top to bottom. */
export function rowsOf(
  top: Folder,
  isOpen: (key: string) => boolean,
): ListRow[] {
  const rows: ListRow[] = [];
  const visit = (
    folder: Folder,
    depth: number,
    parent: string | undefined,
    shown: boolean,
  ): string[] => {
    const made = folder.made ?? [];
    const of = made.length + folder.folders.size + folder.shapes.length;
    const ids: string[] = [];
    let position = 0;
    const add = (shape: SiteShape) => {
      position += 1;
      ids.push(shape.id);
      if (shown)
        rows.push({
          kind: "shape",
          key: shape.id,
          shape,
          depth,
          parent,
          position,
          of,
        });
    };
    made.forEach(add);
    for (const inside of folder.folders.values()) {
      const open = isOpen(inside.key);
      const row: FolderRow = {
        kind: "folder",
        key: inside.key,
        name: inside.name,
        depth,
        parent,
        position: (position += 1),
        of,
        open,
        ids: [],
      };
      if (shown) rows.push(row);
      row.ids = visit(inside, depth + 1, inside.key, shown && open);
      for (const id of row.ids) ids.push(id);
    }
    const first = folder.shapes.filter(urgent);
    const rest = folder.shapes.filter((shape) => !urgent(shape));
    [...first, ...rest].forEach(add);
    return ids;
  };
  visit(top, 0, undefined, true);
  return rows;
}

/** How many of each folder's shapes are in a set, the folders inside it too. */
export function countByFolder(
  shapes: Iterable<SiteShape>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const shape of shapes)
    for (const key of foldersOf(shape))
      counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}
