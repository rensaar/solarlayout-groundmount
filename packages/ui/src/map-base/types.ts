/** Longitude, then latitude, in degrees, as GeoJSON writes them. */
export type MapPosition = readonly [number, number];

/** A place on the map's surface, in pixels from its top left. */
export interface MapPoint {
  x: number;
  y: number;
}

/** A GeoJSON geometry, of the kinds the maps draw. */
export type MapGeometry =
  | { type: "Point"; coordinates: MapPosition }
  | { type: "LineString"; coordinates: readonly MapPosition[] }
  /** One line drawn in parts. The gaps between them are not drawn. */
  | {
      type: "MultiLineString";
      coordinates: readonly (readonly MapPosition[])[];
    }
  | {
      /** The outside, then any holes. Each ring ends where it starts. */
      type: "Polygon";
      coordinates: readonly (readonly MapPosition[])[];
    };

/** What is under everything drawn: satellite imagery, or the plain ground. */
export type MapGround = "imagery" | "plain";

/** Satellite imagery. The app supplies it: the package holds no address or key. */
export interface MapImagery {
  /** The credit its supplier asks for, as they write it. */
  attribution: string;
  /** The address of a tile, with `{z}`, `{x}` and `{y}` in it. */
  tiles: string;
  /** A tile's side in pixels. Default 256. */
  tileSize?: number;
  /** The closest zoom the imagery has. Default 19. */
  maxZoom?: number;
}
