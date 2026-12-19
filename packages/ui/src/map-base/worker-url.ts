/** Where the browser finds MapLibre's worker: MapLibre's own file, which Next.js and Vite both ship. */
export const workerUrl = (): string =>
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href;
