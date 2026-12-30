import "server-only";
import { cache } from "react";
import * as commands from "@/application/site/commands";
import type { DraftRef, PlotPair, Removal } from "@/application/site/ports";
import * as queries from "@/application/site/queries";
import type {
  EditTarget,
  Geometry,
  MapArea,
  TickedPlots,
  Mark,
  GivenSetback,
  ShapeDescription,
  ObstacleType,
  Selection,
  SiteImport,
} from "@/domain/site";
import { apiSite } from "@/infrastructure/api-site";
import { signedInClient } from "./session";

// The composition root for the site context. Every call reads the caller's
// session token afresh.

const site = async () => apiSite(await signedInClient());

/** An import, read once for all of a page that asks for it: each read loads the whole draft. */
export const getImport = cache(async (importId: string) =>
  (await site()).findImport(importId),
);

export async function getReview(found: SiteImport) {
  return queries.review(await site(), found);
}

/** The draft after a change, without the geometry it started with. */
export async function getReviewNow(importId: string, also: queries.Reread) {
  return queries.reread(await site(), importId, also);
}

/** The draft's shapes that may be this plot or obstacle, the likeliest first. */
export async function getMatchCandidates(importId: string, landId: string) {
  return (await site()).matchCandidates(importId, landId);
}

/** What is left to build on in a draft, as it would be saved now. Null when it has none. */
export async function getDraftPreview(importId: string) {
  return (await site()).draftPreview(importId);
}

/** What each answer for 2 plots that overlap gives. Null when they do not overlap now. */
export async function getOverlapAnswers(importId: string, places: PlotPair) {
  return (await site()).overlapAnswers(importId, places);
}

export async function getLand(projectId: string) {
  return queries.land(await site(), projectId);
}

export async function getLandFileLimit() {
  return queries.landFileLimit(await site());
}

export async function getChangeInProgress(projectId: string) {
  return queries.changeInProgress(await site(), projectId);
}

export async function getRevision(siteId: string, number: number) {
  return queries.revision(await site(), siteId, number);
}

export async function getOriginalFile(siteId: string, number: number) {
  return queries.originalFile(await site(), siteId, number);
}

export async function startUpload(fileName: string, sizeBytes: number) {
  return commands.startUpload(await site(), fileName, sizeBytes);
}

export async function startImport(
  projectId: string,
  file: { key: string; fileName: string },
  idempotencyKey: string,
) {
  return commands.startImport(await site(), projectId, file, idempotencyKey);
}

export async function startEdit(
  projectId: string,
  idempotencyKey: string,
  target?: EditTarget,
) {
  return commands.startEdit(await site(), projectId, idempotencyKey, target);
}

export async function getSitePage(projectId: string) {
  return queries.sitePage(await site(), projectId);
}

export async function markShapes(
  draft: DraftRef,
  selection: Selection,
  as: Mark,
  type?: ObstacleType,
) {
  return commands.mark(await site(), draft, selection, as, type);
}

export async function undoChange(draft: DraftRef) {
  return commands.undo(await site(), draft);
}

export async function redoChange(draft: DraftRef) {
  return commands.redo(await site(), draft);
}

export async function checkObstacles(draft: DraftRef) {
  return commands.checkObstacles(await site(), draft);
}

/** The places of the shapes that a map area selects, as the backend finds them. */
export async function getShapesInMapArea(importId: string, area: MapArea) {
  return (await site()).shapesInMapArea(importId, area);
}

/** Whether the plots that are ticked, and not chosen yet, would have too much land. */
export async function checkLand(importId: string, ticked: TickedPlots) {
  return (await site()).checkLand(importId, ticked);
}

export async function acceptOutlines(draft: DraftRef, ticked: TickedPlots) {
  return commands.acceptOutlines(await site(), draft, ticked);
}

export async function acceptObstacles(draft: DraftRef, places: number[]) {
  return commands.acceptObstacles(await site(), draft, places);
}

export async function joinPoints(draft: DraftRef, selection: Selection) {
  return commands.joinPoints(await site(), draft, selection);
}

export async function resolveDefect(
  draft: DraftRef,
  place: number,
  how: { closeWithStraightLine: true } | { keepPart: number },
) {
  return commands.resolveDefect(await site(), draft, place, how);
}

export async function joinPlots(draft: DraftRef, places: PlotPair) {
  return commands.joinPlots(await site(), draft, places);
}

export async function keepSharedLand(
  draft: DraftRef,
  places: PlotPair,
  keptBy: number,
) {
  return commands.keepSharedLand(await site(), draft, places, keptBy);
}

export async function undoRepair(
  draft: DraftRef,
  place: number,
  defect: "gap" | "self-crossing" | "crossing-hole",
) {
  return commands.undoRepair(await site(), draft, place, defect);
}

export async function confirmMatch(draft: DraftRef, place: number, id: string) {
  return commands.confirmMatch(await site(), draft, place, id);
}

export async function markAsNew(draft: DraftRef, place: number) {
  return commands.markAsNew(await site(), draft, place);
}

export async function describeShape(
  draft: DraftRef,
  place: number,
  description: ShapeDescription,
) {
  return commands.describe(await site(), draft, place, description);
}

export async function givePlotSetback(draft: DraftRef, setback: GivenSetback) {
  return commands.givePlotSetback(await site(), draft, setback);
}

export async function getObstacleTypes() {
  return (await site()).obstacleTypes();
}

export async function checkShape(type: ObstacleType, geometry: Geometry) {
  return (await site()).checkShape(type, geometry);
}

export async function addObstacle(
  draft: DraftRef,
  type: ObstacleType,
  geometry: Geometry,
) {
  return commands.addObstacle(await site(), draft, type, geometry);
}

export async function redrawObstacle(
  draft: DraftRef,
  place: number,
  geometry: Geometry,
) {
  return commands.redrawObstacle(await site(), draft, place, geometry);
}

export async function removeObstacle(draft: DraftRef, place: number) {
  return commands.removeObstacle(await site(), draft, place);
}

export async function bringBackObstacle(draft: DraftRef, place: number) {
  return commands.bringBackObstacle(await site(), draft, place);
}

export async function confirmImport(draft: DraftRef) {
  return commands.confirm(await site(), draft);
}

export async function discardImport(draft: DraftRef) {
  return commands.discard(await site(), draft);
}

export async function removeSite(removal: Removal) {
  return commands.remove(await site(), removal);
}
