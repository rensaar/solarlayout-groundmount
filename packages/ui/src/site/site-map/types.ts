import type { MapGeometry } from "../../map-base";

/** A shape's geometry, of the kinds a land file holds. */
export type ShapeGeometry = MapGeometry;

/** What a shape is for. Every shape has one. */
export type ShapeUse = "plot" | "obstacle" | "unmarked" | "left-out";

export type ObstacleType =
  | "tree"
  | "building"
  | "water-body"
  | "stream"
  | "canal"
  | "road"
  | "transmission-line"
  | "other";

/**
 * Why a line's voltage is to check: it is not known, or it is above the
 * highest of the line's own kind, AC or DC, in the default setbacks.
 */
export type VoltageToCheck = "not-known" | "above-table";

/**
 * The distance to keep from a plot's boundary or from an obstacle, in metres.
 * It is its own, or for a plot that of the site for all plots, or the default.
 */
export interface SiteSetback {
  distance: number;
  from: "own" | "site" | "default";
  /** What applies when the one that a person gave is taken away. */
  withoutOwn: number;
  /** The API asks to check it, because it is larger than any default. It counts all the same. */
  toCheck?: boolean;
}

/** A fact that only some obstacle types take, in some forms. */
export type ObstacleFact =
  "height" | "canopy-width" | "line-voltage" | "line-current" | "width";

/** What needs attention. The map marks the first a shape has, in this order. */
export type ShapeStatus = "defect" | "to-check" | "repair";

/** How a shape differs from the current site. */
export type ShapeChange = "unchanged" | "added" | "removed" | "corrected";

/**
 * One shape of a site, or of a file being imported. Every figure and every
 * rule in it is the API's: nothing is measured from the geometry or worked out
 * here, and what the API leaves out is not shown.
 */
export interface SiteShape {
  id: string;
  name: string;
  geometry: ShapeGeometry;
  use: ShapeUse;
  /** The file's folders it is in, outermost first. */
  folder?: readonly string[];
  /** The measured area, in square metres. */
  area?: number;
  /** Metres round a measured area's outside edge. */
  perimeter?: number;
  /** A line's measured length, in metres. */
  length?: number;
  /** What an obstacle is. */
  obstacleType?: ObstacleType;
  /** An obstacle's height in metres, when its type takes one. */
  height?: number;
  /** Whether its height was given. False for one that says 0 because nobody gave it. */
  heightGiven?: boolean;
  /** In metres, for a tree that is a point. */
  canopyWidth?: number;
  /** In metres, for a road, stream or canal drawn as a line. */
  width?: number;
  /** A transmission line's, in kV. Without one it isn't known. */
  voltage?: number;
  /** A transmission line's. */
  current?: "AC" | "DC";
  /** Why its voltage is to check. Without one, there is nothing to check. */
  voltageToCheck?: VoltageToCheck;
  /** In kV, the voltage that its setback is for while its own is not known. */
  assumedVoltage?: number;
  /** For a plot, and for an obstacle with a type. */
  setback?: SiteSetback;
  /** The obstacle types it can be, each with the facts it then takes. */
  factsTaken?: readonly {
    type: ObstacleType;
    facts: readonly ObstacleFact[];
  }[];
  /** Its shape can be moved or drawn again. */
  redrawable?: boolean;
  /** It can be joined with others into a plot. */
  joinable?: boolean;
  /** The plots this one overlaps, and the land they share in square metres. */
  overlaps?: readonly { id: string; name: string; area: number }[];
  /** What the person should look at. The list shows all, the map one. */
  statuses?: readonly ShapeStatus[];
  /** Where its problem or its repair is: the gap, or where the edge crosses itself. */
  defect?: ShapeGeometry;
  /** What its mark on the map means, for a pointer: "A gap of 12 m was closed." */
  hint?: string;
  /** Made by joining these points, by id, in the file's order. */
  joinedFrom?: readonly string[];
  change?: ShapeChange;
  /** The current site's shape, when this one corrects it or may match it. */
  previous?: ShapeGeometry;
  /** The text on the map. Default the name. */
  label?: string;
}
