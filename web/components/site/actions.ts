import * as actions from "@/app/(app)/projects/site-actions";
import { read, readQuietly, sent } from "@/lib/send";

export type { LandStep } from "@/app/(app)/projects/site-actions";
export type { ReviewStep } from "@/app/(app)/projects/site-actions";

// Every action a component calls, sent with a session that has time left
// (lib/send.ts). ESLint keeps components from the actions themselves.

export const startLandUpload = sent(actions.startLandUpload);
export const startLandImport = sent(actions.startLandImport);
export const rereadReview = read(actions.rereadReview);
export const markShapes = sent(actions.markShapes);
export const undoChange = sent(actions.undoChange);
export const redoChange = sent(actions.redoChange);
export const checkObstacles = sent(actions.checkObstacles);
export const shapesInMapArea = read(actions.shapesInMapArea);
export const checkLand = readQuietly(actions.checkLand);
export const acceptOutlines = sent(actions.acceptOutlines);
export const acceptObstacles = sent(actions.acceptObstacles);
export const joinPoints = sent(actions.joinPoints);
export const resolveDefect = sent(actions.resolveDefect);
export const joinPlots = sent(actions.joinPlots);
export const keepSharedLand = sent(actions.keepSharedLand);
export const undoRepair = sent(actions.undoRepair);
export const confirmMatch = sent(actions.confirmMatch);
export const markAsNew = sent(actions.markAsNew);
export const describeShape = sent(actions.describeShape);
export const givePlotSetback = sent(actions.givePlotSetback);
export const discardImport = sent(actions.discardImport);
export const checkShape = read(actions.checkShape);
export const addObstacle = sent(actions.addObstacle);
export const redrawObstacle = sent(actions.redrawObstacle);
export const removeObstacle = sent(actions.removeObstacle);
export const bringBackObstacle = sent(actions.bringBackObstacle);
export const confirmImport = sent(actions.confirmImport);
export const saveSiteEdit = sent(actions.saveSiteEdit);
export const matchCandidates = read(actions.matchCandidates);
export const startSiteEdit = sent(actions.startSiteEdit);
export const removeSite = sent(actions.removeSite);
export const originalFileOf = read(actions.originalFileOf);
