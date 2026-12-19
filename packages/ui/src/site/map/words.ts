import type { Plural } from "../lib/words.ts";
import type { ObstacleType, ShapeStatus, ShapeUse } from "./types.ts";

/** The part of the app's catalog that the map shows. */
export interface MapWords {
  map: {
    label: Plural & { selected: string };
    inView: string;
    inViewFar: string;
    scale: string;
    show: string;
    pickCancel: string;
    view: { use: string; changes: string };
    change: {
      added: string;
      removed: string;
      corrected: string;
      match: string;
    };
    imagery: {
      loading: string;
      failed: string;
      retry: string;
      dismiss: string;
    };
    noMap: { title: string; body: string };
    tools: { label: string; pan: string; select: string };
    layers: {
      title: string;
      ground: string;
      imagery: string;
      noImagery: string;
      plain: string;
      show: string;
      labels: string;
      preview: string;
      leftOut: string;
    };
    zoom: {
      label: string;
      in: string;
      out: string;
      scale: string;
      fit: string;
      selection: string;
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
