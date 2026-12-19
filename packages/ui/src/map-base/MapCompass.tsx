import { NorthArrow, ScaleBar } from "@rensaar/ui";
import { metresPerPixel } from "./map-engine";
import type { Camera } from "./use-map";
import type { MapBaseWords } from "./words";

/** Which way is north, and how far things are apart. */
export function MapCompass({
  camera,
  onNorthUp,
  words,
}: {
  camera: Camera | null;
  onNorthUp: () => void;
  words: MapBaseWords["north"];
}) {
  const bearing = camera?.bearing ?? 0;
  return (
    <div className="flex flex-col items-start gap-2">
      <NorthArrow
        bearing={-bearing}
        onReset={onNorthUp}
        northUpLabel={words.up}
        turnLabel={words.turn}
        // On a narrow map it is there only while the map is turned.
        className={bearing % 360 === 0 ? "@max-tablet/map:hidden" : undefined}
      />
      {camera ? (
        <ScaleBar
          metresPerPixel={metresPerPixel(camera.zoom, camera.latitude)}
        />
      ) : null}
    </div>
  );
}
