"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  fileProblemKey,
  type UploadFailure,
} from "@/application/site/file-problems";
import { fill } from "@/application/projects/view";
import type { ReviewOutcome } from "@/application/site/ports";
import { passedOverIn, tooMuchLandWords } from "@/application/site/view";
import type {
  DrawnShapeProblem,
  LandFileUpload,
  MatchCandidate,
  PassedOver,
  TooMuchLand,
  Readiness,
  SiteImport,
} from "@/domain/site";
import { messages } from "@/lib/messages";
import {
  confirmedPath,
  editShapePath,
  projectPath,
  reviewPath,
  sitePath,
} from "@/lib/routes";
import {
  acceptObstaclesSchema,
  acceptSchema,
  addSchema,
  candidatesSchema,
  checkLandSchema,
  checkShapeSchema,
  redrawSchema,
  describeSchema,
  draftSchema,
  editSchema,
  inMapAreaSchema,
  joinPlotsSchema,
  joinSchema,
  keepSharedLandSchema,
  landImportSchema,
  landUploadSchema,
  markSchema,
  matchSchema,
  originalFileSchema,
  plotSetbackSchema,
  removeSiteSchema,
  rereadSchema,
  resolveSchema,
  shapeSchema,
  undoSchema,
} from "@/lib/validation/site";
import * as site from "@/server/site";

// A project's land file, in 2 steps around the browser's PUT to storage.
// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which reads the file, decides
// whether it gives a draft and checks the caller's permission again.

export type LandStep<T> =
  { ok: true; value: T } | { ok: false; failure: UploadFailure };

/** Signs a PUT of the land file to storage, for the browser to send it. */
export async function startLandUpload(
  request: unknown,
): Promise<LandStep<Pick<LandFileUpload, "key" | "url" | "headers">>> {
  const { fileName, sizeBytes } = landUploadSchema.parse(request);
  const outcome = await site.startUpload(fileName, sizeBytes);
  if (outcome.ok) {
    const { key, url, headers } = outcome.upload;
    return { ok: true, value: { key, url, headers } };
  }
  if (outcome.reason === "denied")
    return { ok: false, failure: { problem: "denied" } };
  return {
    ok: false,
    failure: { problem: "tooLarge", limit: outcome.limit },
  };
}

/**
 * Leaves for a page of the project once its change in progress has started or
 * ended. The browser keeps the pages it visited, and Back would show 1 that
 * still offers what the project no longer does, so each is read again.
 */
function leaveFor(path: Route, projectId: string): never {
  revalidatePath(projectPath(projectId));
  revalidatePath(sitePath(projectId));
  redirect(path);
}

/** Starts a draft from the uploaded file, then opens its review. */
export async function startLandImport(
  request: unknown,
): Promise<LandStep<never>> {
  const { projectId, key, fileName, idempotencyKey } =
    landImportSchema.parse(request);
  const outcome = await site.startImport(
    projectId,
    { key, fileName },
    idempotencyKey,
  );
  if (outcome.ok) leaveFor(reviewPath(projectId, outcome.import.id), projectId);
  if (outcome.reason === "denied")
    return { ok: false, failure: { problem: "denied" } };
  if (outcome.reason === "file") {
    const key = fileProblemKey(outcome.problem);
    return {
      ok: false,
      failure: key
        ? { problem: key, limit: outcome.limit }
        : { problem: "notFound" },
    };
  }
  // Another tab started a change first, or someone archived the project: its
  // page shows it.
  if (outcome.reason === "change-in-progress" || outcome.reason === "archived")
    leaveFor(projectPath(projectId), projectId);
  // A file never conflicts with the project's site: its shapes are matched
  // with it. Any other answer is the error page's.
  throw new Error(`Unexpected answer to a land import: ${outcome.reason}`);
}

// The review of a draft. Each change names the version the page read; the
// backend refuses one made from an older version, and the page then shows
// the draft as it is now. A draft that was confirmed or discarded meanwhile,
// or whose project was archived, sends the person back to the project.

const r = messages.site.review;

/** How a change to a draft ended, in the words the page shows. */
export type ReviewStep =
  | {
      ok: true;
      import: SiteImport;
      /** After marking: the shapes that could not take the mark, by cause. */
      passedOver?: PassedOver[];
      /** After adding an obstacle: its place in the draft. */
      place?: number;
    }
  | {
      ok: false;
      /** Absent when "the change was not made" says enough. */
      title?: string;
      message: string;
    }
  | { ok: false; blockers: Readiness["blockers"] };

const tooMuchLandSaid = (it: TooMuchLand) =>
  fill(r.tooMuchLand.body, tooMuchLandWords(it));

function stepOf(
  draft: { projectId: string },
  outcome: ReviewOutcome,
): ReviewStep {
  if (outcome.ok)
    return {
      ok: true,
      import: outcome.import,
      passedOver: outcome.passedOver,
      place: outcome.place,
    };
  switch (outcome.reason) {
    case "closed":
      return leaveFor(projectPath(draft.projectId), draft.projectId);
    case "stale":
      return { ok: false, message: r.stale };
    case "denied":
      return { ok: false, message: r.denied };
    case "too-much-land":
      return {
        ok: false,
        title: r.tooMuchLand.title,
        message: tooMuchLandSaid(outcome.tooMuchLand),
      };
    case "refused":
      return {
        ok: false,
        message: outcome.passedOver
          ? passedOverIn(r.passedOver.cause, outcome.passedOver)
          : r.refusal[outcome.problem],
      };
  }
}

const refOf = (draft: { importId: string; version: number }) => ({
  importId: draft.importId,
  version: draft.version,
});

/**
 * The draft after a change: its facts, and what else the page asks for. The
 * geometry it started with never changes, so the page reads that only once.
 */
export async function rereadReview(request: unknown) {
  const { importId, also } = rereadSchema.parse(request);
  return site.getReviewNow(importId, also);
}

export async function markShapes(request: unknown): Promise<ReviewStep> {
  const input = markSchema.parse(request);
  return stepOf(
    input,
    await site.markShapes(
      refOf(input),
      input.selection,
      input.mark,
      input.type,
    ),
  );
}

/** Takes back the draft's last change. */
export async function undoChange(request: unknown): Promise<ReviewStep> {
  const input = draftSchema.parse(request);
  return stepOf(input, await site.undoChange(refOf(input)));
}

export async function redoChange(request: unknown): Promise<ReviewStep> {
  const input = draftSchema.parse(request);
  return stepOf(input, await site.redoChange(refOf(input)));
}

/** The obstacles are complete, also when there is none. */
export async function checkObstacles(request: unknown): Promise<ReviewStep> {
  const input = draftSchema.parse(request);
  return stepOf(input, await site.checkObstacles(refOf(input)));
}

/** The ids of the shapes that a map area selects: those wholly inside it. */
export async function shapesInMapArea(request: unknown): Promise<string[]> {
  const { importId, area } = inMapAreaSchema.parse(request);
  return (await site.getShapesInMapArea(importId, area)).map(String);
}

/** What the page says while the ticked plots have too much land. */
export async function checkLand(request: unknown): Promise<string | undefined> {
  const { importId, ticked } = checkLandSchema.parse(request);
  const tooMuchLand = await site.checkLand(importId, ticked);
  return tooMuchLand && tooMuchLandSaid(tooMuchLand);
}

export async function acceptOutlines(request: unknown): Promise<ReviewStep> {
  const input = acceptSchema.parse(request);
  return stepOf(input, await site.acceptOutlines(refOf(input), input.numbers));
}

export async function acceptObstacles(request: unknown): Promise<ReviewStep> {
  const input = acceptObstaclesSchema.parse(request);
  return stepOf(input, await site.acceptObstacles(refOf(input), input.places));
}

export async function joinPoints(request: unknown): Promise<ReviewStep> {
  const input = joinSchema.parse(request);
  return stepOf(
    input,
    await site.joinPoints(refOf(input), { places: input.places }),
  );
}

export async function resolveDefect(request: unknown): Promise<ReviewStep> {
  const input = resolveSchema.parse(request);
  return stepOf(
    input,
    await site.resolveDefect(refOf(input), input.place, input.how),
  );
}

export async function joinPlots(request: unknown): Promise<ReviewStep> {
  const input = joinPlotsSchema.parse(request);
  return stepOf(input, await site.joinPlots(refOf(input), input.places));
}

export async function keepSharedLand(request: unknown): Promise<ReviewStep> {
  const input = keepSharedLandSchema.parse(request);
  return stepOf(
    input,
    await site.keepSharedLand(refOf(input), input.places, input.keptBy),
  );
}

export async function undoRepair(request: unknown): Promise<ReviewStep> {
  const input = undoSchema.parse(request);
  return stepOf(
    input,
    await site.undoRepair(refOf(input), input.place, input.defect),
  );
}

export async function confirmMatch(request: unknown): Promise<ReviewStep> {
  const input = matchSchema.parse(request);
  return stepOf(
    input,
    await site.confirmMatch(refOf(input), input.place, input.id),
  );
}

export async function markAsNew(request: unknown): Promise<ReviewStep> {
  const input = shapeSchema.parse(request);
  return stepOf(input, await site.markAsNew(refOf(input), input.place));
}

export async function describeShape(request: unknown): Promise<ReviewStep> {
  const input = describeSchema.parse(request);
  return stepOf(
    input,
    await site.describeShape(refOf(input), input.place, {
      name: input.name,
      obstacle: input.obstacle,
      setback: input.setback,
    }),
  );
}

/** Gives the site 1 setback for all its plots, or takes it away. */
export async function givePlotSetback(request: unknown): Promise<ReviewStep> {
  const input = plotSetbackSchema.parse(request);
  return stepOf(input, await site.givePlotSetback(refOf(input), input.setback));
}

/** Discards the draft, then goes back to the project. */
export async function discardImport(request: unknown): Promise<ReviewStep> {
  const input = draftSchema.parse(request);
  const step = stepOf(input, await site.discardImport(refOf(input)));
  if (step.ok) leaveFor(projectPath(input.projectId), input.projectId);
  return step;
}

/** Whether a shape, as drawn so far, can be used. It changes nothing. */
export async function checkShape(
  request: unknown,
): Promise<{ problem?: DrawnShapeProblem }> {
  const { type, geometry } = checkShapeSchema.parse(request);
  return { problem: await site.checkShape(type, geometry) };
}

/** Adds an obstacle that the person drew. */
export async function addObstacle(request: unknown): Promise<ReviewStep> {
  const input = addSchema.parse(request);
  return stepOf(
    input,
    await site.addObstacle(refOf(input), input.type, input.geometry),
  );
}

/** Moves an obstacle that was added by hand, or gives it the shape that was drawn again. */
export async function redrawObstacle(request: unknown): Promise<ReviewStep> {
  const input = redrawSchema.parse(request);
  return stepOf(
    input,
    await site.redrawObstacle(refOf(input), input.place, input.geometry),
  );
}

/** Removes an obstacle from the draft. */
export async function removeObstacle(request: unknown): Promise<ReviewStep> {
  const input = shapeSchema.parse(request);
  return stepOf(input, await site.removeObstacle(refOf(input), input.place));
}

/** Brings a removed obstacle back. */
export async function bringBackObstacle(request: unknown): Promise<ReviewStep> {
  const input = shapeSchema.parse(request);
  return stepOf(input, await site.bringBackObstacle(refOf(input), input.place));
}

/** Confirms the import as the site's next revision, then says so on the project's page. */
export async function confirmImport(request: unknown): Promise<ReviewStep> {
  const input = draftSchema.parse(request);
  const { projectId } = input;
  const outcome = await site.confirmImport(refOf(input));
  if (outcome.ok)
    leaveFor(
      confirmedPath(projectId, outcome.site.currentRevision.number),
      projectId,
    );
  if (outcome.reason === "not-ready")
    return { ok: false, blockers: outcome.blockers };
  return stepOf(input, outcome);
}

/**
 * Saves the changes made without a file as the site's next revision. The page
 * then opens the site, and says there what was saved.
 */
export async function saveSiteEdit(
  request: unknown,
): Promise<ReviewStep | { ok: true; revision: number }> {
  const input = draftSchema.parse(request);
  const outcome = await site.confirmImport(refOf(input));
  if (!outcome.ok)
    return outcome.reason === "not-ready"
      ? { ok: false, message: messages.site.edit.notReady }
      : stepOf(input, outcome);
  revalidatePath(projectPath(input.projectId));
  revalidatePath(sitePath(input.projectId));
  return { ok: true, revision: outcome.site.currentRevision.number };
}

/** The shapes that may be a plot or obstacle of the current site, the likeliest first. */
export async function matchCandidates(
  request: unknown,
): Promise<MatchCandidate[]> {
  const { importId, landId } = candidatesSchema.parse(request);
  return site.getMatchCandidates(importId, landId);
}

/**
 * Opens a draft of the site's current revision, at the plot or obstacle that
 * the person chose, if any. A retry with the same key opens the same draft.
 */
export async function startSiteEdit(request: unknown): Promise<void> {
  const { projectId, idempotencyKey, target } = editSchema.parse(request);
  const outcome = await site.startEdit(projectId, idempotencyKey, target);
  if (outcome.ok) {
    const { id } = outcome.import;
    leaveFor(
      outcome.place === undefined
        ? reviewPath(projectId, id)
        : editShapePath(projectId, id, outcome.place),
      projectId,
    );
  }
  if (outcome.reason === "change-in-progress" || outcome.reason === "archived")
    leaveFor(projectPath(projectId), projectId);
  throw new Error(`The site of ${projectId} gave no draft to edit.`);
}

/**
 * Removes the project's site. When the site or its draft changed first, the
 * page is read again, so that its question is about what is there now.
 */
export async function removeSite(
  request: unknown,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { projectId, ...removal } = removeSiteSchema.parse(request);
  const outcome = await site.removeSite(removal);
  if (!outcome.ok && outcome.reason === "denied")
    return { ok: false, message: messages.site.remove.denied };
  // Someone removed the site, or archived the project: its page shows it.
  if (!outcome.ok && outcome.reason === "closed")
    leaveFor(projectPath(projectId), projectId);
  revalidatePath(projectPath(projectId));
  revalidatePath(sitePath(projectId));
  return outcome.ok
    ? { ok: true }
    : { ok: false, message: messages.site.remove.changed };
}

/** A short-lived address of the file a revision came from, or null when it came from none. */
export async function originalFileOf(request: unknown): Promise<string | null> {
  const { siteId, number } = originalFileSchema.parse(request);
  return (await site.getOriginalFile(siteId, number))?.url ?? null;
}
