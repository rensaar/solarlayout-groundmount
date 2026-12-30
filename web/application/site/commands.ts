import type {
  EditTarget,
  Geometry,
  Mark,
  GivenSetback,
  ShapeDescription,
  ObstacleType,
  Selection,
  TickedPlots,
} from "@/domain/site";
import type {
  DraftRef,
  PlotPair,
  Removal,
  SiteBackend,
  StartOutcome,
} from "./ports";

// Each change is the backend's: these only pass on what the person did,
// with the version of the draft they saw.

export async function startUpload(
  site: SiteBackend,
  fileName: string,
  sizeBytes: number,
) {
  return site.startUpload(fileName, sizeBytes);
}

/** Starts a draft from an uploaded file; a retry with the same key starts nothing more. */
export async function startImport(
  site: SiteBackend,
  projectId: string,
  file: { key: string; fileName: string },
  idempotencyKey: string,
) {
  return site.startImport(projectId, file, idempotencyKey);
}

/**
 * Starts a draft from the site's current revision. With a [target], it also
 * says at which place of the draft that is, and removes it when asked. A
 * removal that is refused leaves it on the site, where the person finds it.
 */
export async function startEdit(
  site: SiteBackend,
  projectId: string,
  idempotencyKey: string,
  target?: EditTarget,
): Promise<StartOutcome & { place?: number }> {
  const outcome = await site.startEdit(projectId, idempotencyKey);
  if (!outcome.ok || target === undefined) return outcome;
  const { id: importId, version } = outcome.import;
  const { shapes } = await site.facts(importId);
  const shape = shapes.find((it) => it.match?.id === target.land);
  if (shape === undefined) return outcome;
  // A retry opens the same draft, in which it may be removed already.
  if (target.remove && shape.mark === "obstacle")
    await site.removeObstacle({ importId, version }, shape.place);
  return { ...outcome, place: shape.place };
}

export async function mark(
  site: SiteBackend,
  draft: DraftRef,
  selection: Selection,
  as: Mark,
  type?: ObstacleType,
) {
  return site.mark(draft, selection, as, type);
}

export async function undo(site: SiteBackend, draft: DraftRef) {
  return site.undo(draft);
}

export async function redo(site: SiteBackend, draft: DraftRef) {
  return site.redo(draft);
}

export async function checkObstacles(site: SiteBackend, draft: DraftRef) {
  return site.checkObstacles(draft);
}

export async function acceptOutlines(
  site: SiteBackend,
  draft: DraftRef,
  ticked: TickedPlots,
) {
  return site.acceptOutlines(draft, ticked);
}

export async function acceptObstacles(
  site: SiteBackend,
  draft: DraftRef,
  places: number[],
) {
  return site.acceptObstacles(draft, places);
}

export async function joinPoints(
  site: SiteBackend,
  draft: DraftRef,
  selection: Selection,
) {
  return site.joinPoints(draft, selection);
}

export async function resolveDefect(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
  how: { closeWithStraightLine: true } | { keepPart: number },
) {
  return site.resolveDefect(draft, place, how);
}

export async function joinPlots(
  site: SiteBackend,
  draft: DraftRef,
  places: PlotPair,
) {
  return site.joinPlots(draft, places);
}

export async function keepSharedLand(
  site: SiteBackend,
  draft: DraftRef,
  places: PlotPair,
  keptBy: number,
) {
  return site.keepSharedLand(draft, places, keptBy);
}

export async function undoRepair(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
  defect: "gap" | "self-crossing" | "crossing-hole",
) {
  return site.undoRepair(draft, place, defect);
}

export async function confirmMatch(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
  id: string,
) {
  return site.confirmMatch(draft, place, id);
}

export async function markAsNew(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
) {
  return site.markAsNew(draft, place);
}

export async function describe(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
  description: ShapeDescription,
) {
  return site.describe(draft, place, description);
}

export async function givePlotSetback(
  site: SiteBackend,
  draft: DraftRef,
  setback: GivenSetback,
) {
  return site.givePlotSetback(draft, setback);
}

export async function addObstacle(
  site: SiteBackend,
  draft: DraftRef,
  type: ObstacleType,
  geometry: Geometry,
) {
  return site.addObstacle(draft, type, geometry);
}

export async function redrawObstacle(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
  geometry: Geometry,
) {
  return site.redrawObstacle(draft, place, geometry);
}

export async function removeObstacle(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
) {
  return site.removeObstacle(draft, place);
}

export async function bringBackObstacle(
  site: SiteBackend,
  draft: DraftRef,
  place: number,
) {
  return site.bringBackObstacle(draft, place);
}

export async function confirm(site: SiteBackend, draft: DraftRef) {
  return site.confirm(draft);
}

export async function discard(site: SiteBackend, draft: DraftRef) {
  return site.discard(draft);
}

export async function remove(site: SiteBackend, removal: Removal) {
  return site.remove(removal);
}
