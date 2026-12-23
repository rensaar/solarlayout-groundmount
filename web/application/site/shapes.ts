import type { ShapeStatus, SiteShape } from "@solarlayout/ui/site/site-map";
import type {
  Area,
  DraftFacts,
  DraftShape,
  Geometry,
  ShapeGeometry,
  SiteChange,
} from "@/domain/site";
import type { CurrentLand } from "./view";

const VOLTS_IN_A_KILOVOLT = 1000;

/**
 * A draft's shapes as the map and the list show them: each with its facts,
 * drawn as uploaded, or as the draft repaired or joined it, or the user drew it. A shape's place in
 * the file is its id on the map. Nothing here decides a rule: the API measures
 * each shape, and says what it lacks and what it takes.
 */
export function draftShapes(
  geometry: readonly ShapeGeometry[],
  facts: DraftFacts,
  overlaps: readonly { places: number[]; area: Area }[],
): SiteShape[] {
  const drawn = new Map(geometry.map((it) => [it.place, it.geometry]));
  for (const { place, joined, repaired, drawn: byHand } of facts.madeGeometry) {
    const made = byHand ?? repaired ?? joined;
    if (made) drawn.set(place, made);
  }
  const names = new Map(facts.shapes.map((it) => [it.place, it.name ?? ""]));
  return facts.shapes.flatMap((shape) => {
    const { place, obstacle } = shape;
    const outline = drawn.get(place);
    if (outline === undefined) return [];
    const shared = overlaps
      .filter((it) => it.places.includes(place))
      .flatMap((it) =>
        it.places
          .filter((other) => other !== place)
          .map((other) => ({
            id: String(other),
            name: names.get(other) ?? "",
            area: it.area.value,
          })),
      );
    return {
      id: String(place),
      name: shape.name ?? "",
      geometry: shown(outline),
      use: shape.mark ?? "unmarked",
      folder: shape.folder,
      area: shape.measuredArea?.value,
      perimeter: shape.measuredPerimeter?.value,
      length: shape.measuredLength?.value,
      areaInFile: shape.areaInFile,
      obstacleType: obstacle?.type,
      height: obstacle?.height?.value,
      canopyWidth: obstacle?.canopyWidth?.value,
      width: obstacle?.width?.value,
      voltage:
        obstacle?.lineVoltage === undefined
          ? undefined
          : obstacle.lineVoltage.value / VOLTS_IN_A_KILOVOLT,
      current:
        obstacle?.lineCurrent === "dc" ? "DC" : obstacle?.lineCurrent && "AC",
      voltageToCheck: shape.voltageToCheck,
      factsTaken: shape.factsTaken,
      redrawable: shape.redrawable,
      joinable: shape.joinable,
      overlaps: shared.length > 0 ? shared : undefined,
      statuses: statusesOf(shape),
      defect: locationOf(shape),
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
  if (match) return match.state === "proposed" ? "match" : undefined;
  return origin === "by-hand" ? "added" : undefined;
}

function statusesOf({ defects, voltageToCheck, blockers }: DraftShape) {
  const statuses: ShapeStatus[] = [];
  if (defects.some((it) => it.state === "open" || it.state === "undone"))
    statuses.push("defect");
  if (defects.some((it) => it.state === "repaired")) statuses.push("repair");
  if (voltageToCheck || blockers.includes("no-type")) statuses.push("to-check");
  return statuses.length > 0 ? statuses : undefined;
}

/** Where the problem that the map marks is: an open one before a repaired one. */
function locationOf({ defects }: DraftShape) {
  const marked =
    defects.find((it) => it.state === "open" || it.state === "undone") ??
    defects.find((it) => it.state === "repaired");
  return marked?.location && shown(marked.location);
}

// The domain's geometry, as the library's read-only type takes it.
function shown(geometry: Geometry): SiteShape["geometry"] {
  return geometry;
}

/**
 * The shapes as the map's Changes view draws them, from what confirming the
 * import does (the API's change list). A proposed match stays a match until
 * it is answered, with the current shape behind it. A removed plot or
 * obstacle has no shape in the file, so it is drawn where the current site
 * has it. Only the map takes these: a removed one is not in the list.
 */
/** The map's id for a plot or obstacle that confirming removes. */
const removedId = (id: string) => `removed-${id}`;

/** The map ids of the plots and obstacles that confirming removes, from the API's changes. */
export function removedIds(changes: readonly SiteChange[]): string[] {
  return changes.flatMap((it) =>
    it.kind === "removed" && it.id !== undefined ? [removedId(it.id)] : [],
  );
}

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
      change: shape.change === "match" ? "match" : change.kind,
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
