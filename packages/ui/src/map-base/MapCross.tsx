/** The mark at the map's centre that the map moves under while a person draws. */
export function MapCross() {
  const arms = "M24 4v14M24 30v14M4 24h14M30 24h14";
  return (
    <svg
      aria-hidden="true"
      data-part="cross"
      viewBox="0 0 48 48"
      fill="none"
      className="pointer-events-none absolute top-1/2 left-1/2 size-12 -translate-1/2"
    >
      <path d={arms} strokeWidth={5} className="stroke-map-casing" />
      <path d={arms} strokeWidth={2.5} className="stroke-map-label" />
    </svg>
  );
}
