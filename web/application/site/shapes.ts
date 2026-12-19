import type { ShapeStatus, SiteShape } from "@solarlayout/ui/site/site-map";
import type {
  Area,
  BlockerKind,
  Defect,
  DraftFeature,
  DraftShape,
  Geometry,
  SiteChange,
} from "@/domain/site";
import type { CurrentLand } from "./view";

const VOLTS_IN_A_KILOVOLT = 1000;

/**
 * A draft's shapes as the map and the list show them. The map read gives
 * each shape as uploaded, its mark and its defects; the list read gives the
 * facts a person adds, such as an obstacle's height. They meet at the shape's
 * place in the file, which is also its id on the map. Nothing here decides a
 * rule: the API measures each shape, and says what it lacks and what it takes.
 */
export function draftShapes(
  features: readonly DraftFeature[],
  facts: readonly DraftShape[],
  overlaps: readonly { places: number[]; area: Area }[],
): SiteShape[] {
  const byPlace = new Map(facts.map((it) => [it.place, it]));
  const names = new Map(
    features.map((it) => [it.properties.place, it.properties.name ?? ""]),
  );
  return features.map(({ geometry, properties }) => {
    const {
      place,
      name,
      folder,
      mark,
      obstacleType,
      match,
      defects,
      repaired,
    } = properties;
    const listed = byPlace.get(place);
    const obstacle = listed?.obstacle;
    const joinedFrom = listed?.joinedFrom ?? [];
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
      name: name ?? "",
      geometry: shown(repaired ?? geometry),
      use: mark ?? "unmarked",
      folder,
      area: listed?.measuredArea?.value,
      perimeter: listed?.measuredPerimeter?.value,
      length: listed?.measuredLength?.value,
      areaInFile: listed?.areaInFile,
      obstacleType: obstacle?.type ?? obstacleType,
      height: obstacle?.height?.value,
      width: obstacle?.width?.value,
      voltage:
        obstacle?.lineVoltage === undefined
          ? undefined
          : obstacle.lineVoltage.value / VOLTS_IN_A_KILOVOLT,
      current:
        obstacle?.lineCurrent === "dc" ? "DC" : obstacle?.lineCurrent && "AC",
      voltageToCheck: listed?.voltageToCheck,
      factsTaken: listed?.factsTaken,
      joinable: listed?.joinable,
      overlaps: shared.length > 0 ? shared : undefined,
      statuses: statusesOf(defects, listed),
      joinedFrom: joinedFrom.length > 0 ? joinedFrom.map(String) : undefined,
      change: match?.state === "proposed" ? "match" : undefined,
    } satisfies SiteShape;
  });
}

/** The blockers that ask for a fact of an obstacle. The others have their own marks. */
const FACTS_MISSING: readonly BlockerKind[] = ["no-type", "no-height"];

function statusesOf(defects: readonly Defect[], listed?: DraftShape) {
  const statuses: ShapeStatus[] = [];
  if (defects.some((it) => it.state === "open")) statuses.push("defect");
  if (defects.some((it) => it.state === "repaired")) statuses.push("repair");
  if (
    listed?.voltageToCheck ||
    listed?.blockers.some((it) => FACTS_MISSING.includes(it))
  )
    statuses.push("to-check");
  return statuses.length > 0 ? statuses : undefined;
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
