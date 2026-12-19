import type { Plural } from "../../lib/words";
import type { MapBaseWords, MapGroundWords } from "../../map-base";
import type { ObstacleType, ShapeStatus, ShapeUse } from "./types";

/** The part of the app's catalog that the map shows. */
export interface SiteMapWords {
  map: MapBaseWords & {
    label: Plural & { selected: string };
    inView: string;
    inViewFar: string;
    show: string;
    pickCancel: string;
    view: { use: string; changes: string };
    change: {
      added: string;
      removed: string;
      corrected: string;
      match: string;
    };
    tools: { label: string; pan: string; select: string };
    layers: MapGroundWords & {
      title: string;
      show: string;
      labels: string;
      preview: string;
      leftOut: string;
    };
    say: {
      none: string;
      selected: string;
      use: Record<ShapeUse, string>;
      obstacle: Record<ObstacleType, string>;
      status: Record<ShapeStatus, string>;
      match: string;
    };
  };
  legend: {
    title: string;
    changes: string;
    unchanged: string;
    added: string;
    corrected: string;
    removed: string;
    match: string;
    use: Record<ShapeUse, string>;
    status: Record<ShapeStatus, string>;
    preview: {
      title: string;
      buildable: string;
      plots: string;
      obstacles: string;
    };
  };
}
