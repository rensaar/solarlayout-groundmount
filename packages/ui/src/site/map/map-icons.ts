import {
  Building,
  Droplet,
  Link2,
  type LucideIcon,
  Minus,
  OctagonAlert,
  PencilLine,
  Plus,
  Route,
  Shapes,
  Spline,
  TreeDeciduous,
  TriangleAlert,
  UtilityPole,
  Waves,
  Wrench,
} from "lucide-react";
import { type MarkerKind, markerIcon, typeIcon } from "./map-data.ts";
import type { MarkerTone } from "./map-images.ts";
import type { ObstacleType } from "./types.ts";

export interface MapMarker {
  icon: LucideIcon;
  tone: MarkerTone;
}

export const OBSTACLES: Record<ObstacleType, { icon: LucideIcon }> = {
  tree: { icon: TreeDeciduous },
  building: { icon: Building },
  "water-body": { icon: Droplet },
  stream: { icon: Spline },
  canal: { icon: Waves },
  road: { icon: Route },
  "transmission-line": {
    icon: UtilityPole,
  },
  other: { icon: Shapes },
};

export const MARKERS: Record<MarkerKind, MapMarker> = {
  defect: { icon: OctagonAlert, tone: "danger" },
  "to-check": { icon: TriangleAlert, tone: "warning" },
  repair: {
    icon: Wrench,
    tone: "neutral",
  },
  match: { icon: Link2, tone: "warning" },
  added: { icon: Plus, tone: "success" },
  removed: { icon: Minus, tone: "danger" },
  corrected: { icon: PencilLine, tone: "neutral" },
};

/** Every marker the map can draw, by the name its layers ask for. */
export const MARKER_IMAGES: {
  id: string;
  icon: LucideIcon;
  tone: MarkerTone;
}[] = [
  ...(Object.keys(OBSTACLES) as ObstacleType[]).map((type) => ({
    id: typeIcon(type),
    icon: OBSTACLES[type].icon,
    tone: "neutral" as const,
  })),
  ...(Object.keys(MARKERS) as MarkerKind[]).map((kind) => ({
    id: markerIcon(kind),
    icon: MARKERS[kind].icon,
    tone: MARKERS[kind].tone,
  })),
];
