import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import { sidesOf } from "../shape-details/obstacle-facts";
import type { SiteShape } from "../site-map";
import { formatArea, formatLength, formatSetback } from "../size";
import type { SiteRecordWords } from "./words";

/** A line of a record, with a value or several, one below the other. */
export interface Fact {
  term: string;
  values: readonly string[];
  numeric?: boolean;
  /** What the value leaves open, below it. */
  note?: string;
}

const metres = (n: number | undefined) =>
  n === undefined ? [] : [`${String(n)} m`];

/** How many holes are drawn in an area. */
export const holesIn = ({ geometry }: SiteShape): number =>
  geometry.type === "Polygon" ? geometry.coordinates.length - 1 : 0;

/** What a plot or an obstacle has to say. A fact it does not have is left out. */
export function recordOf(shape: SiteShape, words: SiteRecordWords): Fact[] {
  const { record } = words.site;
  const type = shape.obstacleType;
  const area = {
    term: record.area,
    values: shape.area === undefined ? [] : [formatArea(shape.area)],
    numeric: true,
  };
  // A plot that differs from the site says what the site has, and an obstacle
  // drawn as a line that its setback is on both sides.
  const { setback } = shape;
  const sides = sidesOf(shape);
  const kept = {
    term: record.setback,
    values: setback
      ? [
          formatSetback(setback.distance),
          ...(shape.use === "plot" && setback.from === "own"
            ? [
                fill(record.setbackOfSite, {
                  value: formatSetback(setback.withoutOwn),
                }),
              ]
            : []),
        ]
      : [],
    note: sides && record.eachSide[sides],
    numeric: true,
  };
  const facts: Fact[] =
    shape.use === "plot"
      ? [
          area,
          kept,
          {
            term: record.perimeter,
            values:
              shape.perimeter === undefined
                ? []
                : [formatLength(shape.perimeter)],
            numeric: true,
          },
          {
            term: record.holes,
            values: [
              holesIn(shape) > 0 ? formatCount(holesIn(shape)) : record.none,
            ],
          },
          {
            term: record.overlaps,
            values: (shape.overlaps ?? []).map((other) =>
              [other.name, formatArea(other.area)].join(
                words.details.head.separator,
              ),
            ),
          },
        ]
      : [
          { term: record.type, values: type ? [words.shape.type[type]] : [] },
          area,
          {
            term: record.length,
            values:
              shape.length === undefined ? [] : [formatLength(shape.length)],
            numeric: true,
          },
          kept,
          {
            term: record.height,
            values: metres(shape.height),
            note:
              shape.heightGiven === false ? record.heightNotGiven : undefined,
            numeric: true,
          },
          {
            term: record.canopyWidth,
            values: metres(shape.canopyWidth),
            numeric: true,
          },
          { term: record.width, values: metres(shape.width), numeric: true },
          {
            term: record.voltage,
            values:
              shape.voltageToCheck === "not-known"
                ? [
                    shape.assumedVoltage === undefined
                      ? record.notKnown
                      : fill(record.assumed, {
                          value: `${formatCount(shape.assumedVoltage)} kV`,
                        }),
                  ]
                : shape.voltage === undefined
                  ? []
                  : [`${String(shape.voltage)} kV`],
          },
          {
            term: record.current,
            values: shape.current
              ? [words.details.currents[shape.current]]
              : [],
          },
        ];
  return facts.filter(({ values }) => values.length > 0);
}
