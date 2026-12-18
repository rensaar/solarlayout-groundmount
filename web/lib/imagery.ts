import type { MapImagery } from "@rensaar/ui/map";

// Esri World Imagery under the site map (ADR 042). The only file that reads
// the key: a basemap-only key, limited to the platform's web addresses, so
// it may reach the browser. Only tile requests carry it to Esri.
const WORLD_IMAGERY =
  "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const key = process.env.NEXT_PUBLIC_ESRI_API_KEY;

/** The site map's imagery, or undefined without a key: the map is then the plain ground. */
export const siteImagery: MapImagery | undefined = key
  ? {
      tiles: `${WORLD_IMAGERY}?token=${encodeURIComponent(key)}`,
      tileSize: 256,
      maxZoom: 19,
    }
  : undefined;
