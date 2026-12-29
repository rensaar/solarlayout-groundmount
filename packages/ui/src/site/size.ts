// How a size reads, as the brand book writes map units.

const HECTARE = 10_000;
const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const tenths = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const hundredths = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Land as the brand book writes it: "18.6 ha", "0.45 ha", then "300 m²" below a
 * tenth of a hectare and "0.6 m²" below one. The unit follows the rounded size,
 * so that 9,996 m² is "1.0 ha".
 */
export function formatArea(squareMetres: number): string {
  if (Math.round(squareMetres * 10) < 10)
    return `${tenths.format(squareMetres)} m²`;
  if (Math.round(squareMetres) < HECTARE / 10)
    return `${whole.format(squareMetres)} m²`;
  const hectares = squareMetres / HECTARE;
  return `${(Math.round(hectares * 100) < 100 ? hundredths : tenths).format(hectares)} ha`;
}

/** "0.4 m" below 1 m, as small as a gap can be, "140 m", "1,742 m", then "12.40 km" from 10,000 m. */
export function formatLength(metres: number): string {
  if (Math.round(metres * 10) < 10) return `${tenths.format(metres)} m`;
  return Math.round(metres) < 10_000
    ? `${whole.format(metres)} m`
    : `${hundredths.format(metres / 1_000)} km`;
}

const exact = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** A setback as it was given, not rounded to whole metres: "6 m", "13.5 m". */
export const formatSetback = (metres: number): string =>
  `${exact.format(metres)} m`;
