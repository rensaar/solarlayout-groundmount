import type { ShapeStatus, SiteShape } from "@solarlayout/ui/site/site-map";
import type {
  DraftFacts,
  DraftShape,
  Geometry,
  Overlap,
  ShapeGeometry,
  SiteChange,
} from "@/domain/site";
import { toSolveOf } from "./overlaps";
import {
  type CurrentLand,
  kilovolts,
  obstacleFacts,
  setbackShown,
} from "./view";

/**
 * A draft's shapes as the map and the list show them: each with its facts,
 * drawn as uploaded, or as the draft repaired or joined it, or the user drew it. A shape's place in
 * the file is its id on the map. Nothing here decides a rule: the API measures
 * each shape, and says what it lacks and what it takes.
 */
export function draftShapes(
  geometry: readonly ShapeGeometry[],
  facts: DraftFacts,
  overlaps: readonly Overlap[],
): SiteShape[] {
  const drawn = new Map(geometry.map((it) => [it.place, it.geometry]));
  for (const made of facts.madeGeometry) {
    const { place } = made;
    const shape = made.drawn ?? made.keptLand ?? made.repaired ?? made.joined;
    if (shape) drawn.set(place, shape);
  }
  const names = new Map(facts.shapes.map((it) => [it.place, it.name ?? ""]));
  const shared = new Map<
    number,
    NonNullable<SiteShape["overlaps"]>[number][]
  >();
  // What was solved is no overlap any more: 1 of the 2 has the land.
  const toSolve = toSolveOf(overlaps);
  for (const { places, area } of toSolve)
    for (const place of places)
      shared.set(place, [
        ...(shared.get(place) ?? []),
        ...places
          .filter((other) => other !== place)
          .map((other) => ({
            id: String(other),
            name: names.get(other) ?? "",
            area: area.value,
          })),
      ]);
  return facts.shapes.flatMap((shape) => {
    const { place } = shape;
    const outline = drawn.get(place);
    if (outline === undefined) return [];
    const land = landToSolve(toSolve, place);
    return {
      id: String(place),
      name: shape.name ?? "",
      geometry: shown(outline),
      use: shape.mark ?? "unmarked",
      folder: shape.folder,
      area: shape.measuredArea?.value,
      perimeter: shape.measuredPerimeter?.value,
      length: shape.measuredLength?.value,
      ...obstacleFacts(shape.obstacle),
      heightGiven: shape.heightGiven,
      voltageToCheck: shape.voltageToCheck,
      assumedVoltage: shape.assumedVoltage && kilovolts(shape.assumedVoltage),
      setback:
        shape.setback && setbackShown(shape.setback, hasSetbackToCheck(shape)),
      factsTaken: shape.factsTaken,
      redrawable: shape.redrawable,
      joinable: shape.joinable,
      overlaps: shared.get(place),
      statuses: statusesOf(shape, land !== undefined),
      defect: land ?? locationOf(shape),
      joinedFrom:
        shape.joinedFrom.length > 0 ? shape.joinedFrom.map(String) : undefined,
      change: changeOf(shape),
    } satisfies SiteShape;
  });
}

/**
 * The shapes of an import from a file: those of the file, and the obstacles
 * added by hand that it keeps. Those are removed and never marked, so nothing
 * to mark from has them. A removed one is in neither, until Undo.
 */
export function byOrigin(
  shapes: readonly SiteShape[],
  facts: Readonly<Record<string, Pick<DraftShape, "origin">>>,
) {
  const isByHand = (it: SiteShape) => facts[it.id]?.origin === "by-hand";
  return {
    inFile: shapes.filter((it) => !isByHand(it)),
    byHand: shapes.filter((it) => isByHand(it) && it.use === "obstacle"),
  };
}

/** An obstacle added by hand that is not on the current site is new. */
function changeOf({ match, origin }: DraftShape) {
  return !match && origin === "by-hand" ? "added" : undefined;
}

const hasSetbackToCheck = ({ notices }: DraftShape) =>
  notices.includes("setback-to-check");

function statusesOf(shape: DraftShape, hasLandToSolve: boolean) {
  const { defects, voltageToCheck, blockers } = shape;
  const statuses: ShapeStatus[] = [];
  if (
    hasLandToSolve ||
    defects.some((it) => it.state === "open" || it.state === "undone")
  )
    statuses.push("defect");
  if (defects.some((it) => it.state === "repaired")) statuses.push("repair");
  if (
    voltageToCheck ||
    blockers.includes("no-type") ||
    hasSetbackToCheck(shape)
  )
    statuses.push("to-check");
  return statuses.length > 0 ? statuses : undefined;
}

/** Where the problem that the map marks is: an open one before a repaired one. */
function locationOf({ defects }: DraftShape) {
  const marked =
    defects.find((it) => it.state === "open" || it.state === "undone") ??
    defects.find((it) => it.state === "repaired");
  return marked?.location && shown(marked.location);
}

/** The edges of the land to solve, for the map to mark. Only the first of the 2 plots has them, so that 1 overlap has 1 mark. */
function landToSolve(
  toSolve: readonly Overlap[],
  place: number,
): SiteShape["defect"] {
  const edges = toSolve
    .filter((it) => it.places[0] === place)
    .flatMap((it) => it.land)
    .flatMap((it) => (it.type === "Polygon" ? it.coordinates : []));
  return edges.length > 0
    ? { type: "MultiLineString", coordinates: edges }
    : undefined;
}

// The domain's geometry, as the library's read-only type takes it.
function shown(geometry: Geometry): SiteShape["geometry"] {
  return geometry;
}

/** The map's id for a plot or obstacle that confirming removes. */
export const removedId = (id: string) => `removed-${id}`;

/**
 * The shapes as the map's Changes view draws them, from what confirming the
 * import does (the API's change list). A corrected one has the shape it had
 * behind it. A removed plot or obstacle has no shape in the file, so it is
 * drawn where the current site has it.
 */
export function withChanges(
  shapes: readonly SiteShape[],
  changes: readonly SiteChange[],
  land: Readonly<Record<string, CurrentLand>>,
): SiteShape[] {
  const byPlace = new Map(
    changes.flatMap((it) =>
      it.place === undefined ? [] : [[String(it.place), it] as const],
    ),
  );
  const changed = shapes.map((shape): SiteShape => {
    const change = byPlace.get(shape.id);
    if (change === undefined) return shape;
    const previous =
      change.id === undefined ? undefined : land[change.id]?.geometry;
    return {
      ...shape,
      change: change.kind,
      ...(previous !== undefined && change.kind !== "unchanged"
        ? { previous }
        : {}),
    };
  });
  const removed = changes.flatMap((change): SiteShape[] => {
    const current = change.id === undefined ? undefined : land[change.id];
    if (change.kind !== "removed" || change.id === undefined || !current)
      return [];
    return [
      {
        id: removedId(change.id),
        name: change.name ?? current.name,
        geometry: current.geometry,
        use: change.mark,
        change: "removed",
      },
    ];
  });
  return [...changed, ...removed];
}
