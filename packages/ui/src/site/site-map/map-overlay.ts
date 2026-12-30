import type { MapPosition } from "../../map-base";
import { anchorOf, cornerOf, rings } from "../../map-base/geometry";
import type { ShapeGeometry, SiteShape } from "./types";

/** What a fix would do, shown before anyone presses it. */
export type SiteMapPreview = {
  /** The shape being fixed. */
  shape: string;
} & (
  | {
      /** The straight line that would close the boundary. */
      closing: ShapeGeometry;
      /** "140 m, closes as a straight line". */
      label: string;
    }
  | {
      keep: { geometry: ShapeGeometry; label: string };
      drop: { geometry: ShapeGeometry; label: string };
    }
);

/** An outline drawn over the site, with its name. */
export interface SiteMapOutline {
  geometry: ShapeGeometry;
  label: string;
  /**
   * Chosen, cleared by the person, or a plot as the current site draws it,
   * dash-dot. An edge that goes away is dotted under the plots, and land that
   * 2 plots share is filled once more. Default "chosen".
   */
  look?: "chosen" | "cleared" | "current" | "gone" | "shared";
}

export interface Buildable {
  areas: readonly ShapeGeometry[];
  /** The whole area, for the legend: "41.8 ha". */
  total: string;
  /** A label in one of the areas: "Buildable 31.2 ha". */
  labels?: readonly { at: MapPosition; text: string }[];
}

/** Something drawn over the site for a moment: a tag, a preview, a number. */
export interface OverlayFeature {
  type: "Feature";
  properties: {
    kind:
      | "buildable"
      | "closing"
      | "kept"
      | "dropped"
      | "previous"
      | "cleared"
      | "gone"
      | "shared"
      | "note"
      | "number"
      | "tag";
    text?: string;
    /** Clear of the marker at the same place. */
    below?: boolean;
    /** Where a note sits: in an area, or under a marker. */
    place?: "centre" | "below";
  };
  geometry: SiteShape["geometry"];
}

const point = (coordinates: MapPosition): ShapeGeometry => ({
  type: "Point",
  coordinates,
});

const lowest = (geometry: ShapeGeometry): MapPosition =>
  rings(geometry)
    .flat()
    .reduce((low, at) => (at[1] < low[1] ? at : low), cornerOf(geometry));

/** A number on each point, in their order. */
const ordered = (points: readonly SiteShape[]): OverlayFeature[] =>
  points.map((it, i) => ({
    type: "Feature",
    properties: { kind: "number", text: String(i + 1) },
    geometry: point(anchorOf(it.geometry)),
  }));

export interface OverlayOptions {
  shapes: ReadonlyMap<string, SiteShape>;
  selected: readonly SiteShape[];
  /** The shape that the pointer or the keyboard is on. It has a tag too. */
  named?: SiteShape;
  /** Points that are chosen, each with its number in this order. */
  points?: readonly SiteShape[];
  preview?: SiteMapPreview;
  outlines?: readonly SiteMapOutline[];
  buildable?: Buildable;
}

/**
 * The shapes whose names are on tags, in place of their labels: the one that
 * is pointed at, and one selected shape. Many would hide the map.
 */
export function taggedOf({
  selected,
  named,
  preview,
}: Pick<OverlayOptions, "selected" | "named" | "preview">): SiteShape[] {
  const only = selected.length === 1 ? selected : [];
  const other = named && named.id !== only[0]?.id ? [named] : [];
  return [...only, ...other].filter((it) => it.id !== preview?.shape);
}

/** Everything drawn over the site for a moment. */
export function overlayOf({
  shapes,
  selected,
  named,
  points = [],
  preview,
  outlines = [],
  buildable,
}: OverlayOptions): OverlayFeature[] {
  const list: OverlayFeature[] = [];
  const add = (
    kind: OverlayFeature["properties"]["kind"],
    geometry: ShapeGeometry,
    rest: Partial<OverlayFeature["properties"]> = {},
  ) => {
    list.push({ type: "Feature", properties: { kind, ...rest }, geometry });
  };

  for (const area of buildable?.areas ?? []) add("buildable", area);
  for (const { at, text } of buildable?.labels ?? [])
    add("note", point(at), { text, place: "centre" });

  if (preview && "closing" in preview) {
    add("closing", preview.closing);
    add("note", point(anchorOf(preview.closing)), {
      text: preview.label,
      place: "below",
    });
  } else if (preview) {
    add("dropped", preview.drop.geometry);
    add("kept", preview.keep.geometry);
    add("note", point(anchorOf(preview.keep.geometry)), {
      text: preview.keep.label,
      // Clear of its type, which is in the middle.
      place: shapes.get(preview.shape)?.obstacleType ? "below" : "centre",
    });
    add("note", point(anchorOf(preview.drop.geometry)), {
      text: preview.drop.label,
      place: "centre",
    });
  }

  for (const { geometry, label, look = "chosen" } of outlines) {
    if (look !== "current") {
      add(look === "chosen" ? "kept" : look, geometry);
      if (label !== "")
        add("note", point(anchorOf(geometry)), {
          text: label,
          place: "centre",
        });
    } else {
      add("previous", geometry);
      add("note", point(lowest(geometry)), { text: label, place: "below" });
    }
  }

  list.push(...ordered(points));
  // Lines are joined where they meet, so a number on each would say nothing.
  for (const shape of shapes.values())
    if (shape.joinedFrom)
      list.push(
        ...ordered(
          shape.joinedFrom
            .flatMap((id) => shapes.get(id) ?? [])
            .filter((it) => it.geometry.type === "Point"),
        ),
      );

  for (const tagged of taggedOf({ selected, named, preview }))
    add("tag", point(anchorOf(tagged.geometry)), {
      // Without a label on the map, it still has a name.
      text: tagged.label === "" ? tagged.name : (tagged.label ?? tagged.name),
      below: tagged.use === "obstacle" || tagged.geometry.type !== "Polygon",
    });
  return list;
}
