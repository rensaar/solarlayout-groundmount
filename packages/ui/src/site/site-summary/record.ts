import { formatCount } from "../../lib/count";
import { areaOf, rings } from "../../map-base";
import type { SiteShape } from "../site-map";
import {
  formatArea,
  formatLength,
  lengthOf,
  sizeOf,
} from "../site-map/describe";
import type { SiteRecordWords } from "./words";

/** A line of a record, with a value or several, one below the other. */
export interface Fact {
  term: string;
  values: readonly string[];
  numeric?: boolean;
}

const metres = (n: number | undefined) =>
  n === undefined ? [] : [`${String(n)} m`];

/** What a plot or an obstacle has to say. A fact it does not have is left out. */
export function recordOf(shape: SiteShape, words: SiteRecordWords): Fact[] {
  const { record } = words.site;
  const { geometry, obstacleType: type } = shape;
  if (shape.use === "plot") {
    const holes = rings(geometry).length - 1;
    return [
      {
        term: record.area,
        values: [formatArea(areaOf(geometry))],
        numeric: true,
      },
      {
        term: record.perimeter,
        values: [formatLength(lengthOf(geometry))],
        numeric: true,
      },
      {
        term: record.holes,
        values: [holes > 0 ? formatCount(holes) : record.none],
      },
      {
        term: record.overlaps,
        values: (shape.overlaps ?? []).map((other) =>
          [other.name, formatArea(other.area)].join(
            words.details.head.separator,
          ),
        ),
      },
    ].filter(({ values }) => values.length > 0);
  }
  const size = sizeOf(geometry);
  const line =
    geometry.type === "LineString" || geometry.type === "MultiLineString";
  return [
    { term: record.type, values: type ? [words.shape.type[type]] : [] },
    {
      term: geometry.type === "Polygon" ? record.area : record.length,
      values: size === undefined ? [] : [size],
      numeric: true,
    },
    { term: record.height, values: metres(shape.height), numeric: true },
    {
      term: record.width,
      values: line ? metres(shape.width) : [],
      numeric: true,
    },
    ...(type === "transmission-line"
      ? [
          {
            term: record.voltage,
            values: [
              shape.voltage === undefined
                ? record.notKnown
                : `${String(shape.voltage)} kV`,
            ],
          },
          {
            term: record.current,
            values: [words.details.currents[shape.current ?? "AC"]],
          },
        ]
      : []),
  ].filter(({ values }) => values.length > 0);
}
