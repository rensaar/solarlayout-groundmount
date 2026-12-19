import type { MapImagery } from "@solarlayout/ui/site/map";

// Esri World Imagery under the site map (ADR 042). The only file that reads
// the key: a basemap-only key, limited to the platform's web addresses, so
// it may reach the browser. Only tile requests carry it to Esri.
const WORLD_IMAGERY =
  "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const key = process.env.NEXT_PUBLIC_ESRI_API_KEY;

/** The site map's imagery, or undefined without a key: the map is then the plain ground. */
export const siteImagery: MapImagery | undefined = key
  ? {
      // Esri asks for this credit in these words.
      attribution:
        "Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
      tiles: `${WORLD_IMAGERY}?token=${encodeURIComponent(key)}`,
      tileSize: 256,
      maxZoom: 19,
    }
  : undefined;
