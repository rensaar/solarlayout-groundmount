import type { ApiClient } from "@solarlayout/api-client";
import {
  LAND_FILE_PROBLEMS,
  REVIEW_REFUSALS,
  type ConfirmOutcome,
  type DraftRef,
  type ReviewOutcome,
  type SiteBackend,
  type StartOutcome,
} from "@/application/site/ports";
import type {
  PassedOver,
  Blocker,
  BuildableAreaPreview,
  DraftBuildableAreaPreview,
  DraftFacts,
  MatchCandidate,
  ObstacleTypes,
  ShapeGeometry,
  Site,
  SiteImport,
  SiteChange,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
  SiteSuggestion,
  SuggestedOutline,
  TooMuchLand,
  OverlapAnswers,
} from "@/domain/site";
import { ApiError, problemCode } from "./api-error";

/** A project's site and its imports through the client generated from contracts/site.yaml. */
export function apiSite(client: ApiClient): SiteBackend {
  const api = client.site;
  const ifMatch = (draft: DraftRef) => ({
    path: { importId: draft.importId },
    header: { "If-Match": `"${String(draft.version)}"` },
  });
  const atPlace = (draft: DraftRef, place: number) => ({
    path: { importId: draft.importId, place },
    header: { "If-Match": `"${String(draft.version)}"` },
  });

  return {
    async landFileLimit() {
      const { data, error, response } = await api.GET(
        "/v1/sites/uploads/limits",
      );
      if (response.status === 403) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data.maxSizeBytes;
    },

    async startUpload(fileName, sizeBytes) {
      const { data, error, response } = await api.POST("/v1/sites/uploads", {
        body: { fileName, sizeBytes },
      });
      if (data !== undefined) return { ok: true, upload: data };
      if (response.status === 403) return { ok: false, reason: "denied" };
      const limit = sizeLimit(error);
      if (response.status === 422 && limit !== undefined)
        return { ok: false, reason: "too-large", limit };
      throw new ApiError(response.status, error);
    },

    async startImport(projectId, file, idempotencyKey) {
      const { data, error, response } = await api.POST(
        "/v1/projects/{projectId}/site-imports",
        {
          params: {
            path: { projectId },
            header: { "Idempotency-Key": idempotencyKey },
          },
          body: { file },
        },
      );
      return startOutcome(data as SiteImport | undefined, error, response);
    },

    async startEdit(projectId, idempotencyKey) {
      const { data, error, response } = await api.POST(
        "/v1/projects/{projectId}/site-imports",
        {
          params: {
            path: { projectId },
            header: { "Idempotency-Key": idempotencyKey },
          },
          body: { fromCurrentRevision: true },
        },
      );
      return startOutcome(data as SiteImport | undefined, error, response);
    },

    async changeInProgress(projectId) {
      const { data, error, response } = await api.GET(
        "/v1/projects/{projectId}/site-imports",
        { params: { path: { projectId }, query: { state: "draft" } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return (data.items[0] as SiteImportOverview | undefined) ?? null;
    },

    async findImport(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}",
        { params: { path: { importId } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      // The generated client does not say that an overlap has 2 places.
      return data as unknown as SiteImport;
    },

    async geometry(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/geometry",
        { params: { path: { importId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.shapes as ShapeGeometry[];
    },

    async facts(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/facts",
        { params: { path: { importId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data as DraftFacts;
    },

    async shapesInMapArea(importId, area) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/shapes-in-map-area",
        { params: { path: { importId }, query: area } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.places;
    },

    async checkLand(importId, ticked) {
      const { data, error, response } = await api.POST(
        "/v1/site-imports/{importId}/check-land",
        { params: { path: { importId } }, body: ticked },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.tooMuchLand;
    },

    async suggestedOutlines(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/suggested-outlines",
        { params: { path: { importId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.items as SuggestedOutline[];
    },

    async suggestion(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/suggestion",
        { params: { path: { importId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data as SiteSuggestion;
    },

    async acceptObstacles(draft, places) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/accept-obstacles",
        { params: ifMatch(draft), body: { places } },
      );
      return reviewOutcome(answer);
    },

    async acceptOutlines(draft, numbers) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/accept-outlines",
        { params: ifMatch(draft), body: { numbers } },
      );
      return reviewOutcome(answer);
    },

    async mark(draft, selection, mark, type) {
      const answer = await api.POST("/v1/site-imports/{importId}/mark", {
        params: ifMatch(draft),
        body: { selection, mark, type },
      });
      const outcome = reviewOutcome({ ...answer, data: answer.data?.import });
      return outcome.ok
        ? { ...outcome, passedOver: answer.data?.passedOver }
        : outcome;
    },

    async undo(draft) {
      const answer = await api.POST("/v1/site-imports/{importId}/undo", {
        params: ifMatch(draft),
      });
      return reviewOutcome(answer);
    },

    async redo(draft) {
      const answer = await api.POST("/v1/site-imports/{importId}/redo", {
        params: ifMatch(draft),
      });
      return reviewOutcome(answer);
    },

    async checkObstacles(draft) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/check-obstacles",
        { params: ifMatch(draft) },
      );
      return reviewOutcome(answer);
    },

    async joinPoints(draft, selection) {
      const answer = await api.POST("/v1/site-imports/{importId}/join-points", {
        params: ifMatch(draft),
        body: { selection },
      });
      return reviewOutcome(answer);
    },

    async resolveDefect(draft, place, how) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/resolve",
        { params: atPlace(draft, place), body: how },
      );
      return reviewOutcome(answer);
    },

    async joinPlots(draft, places) {
      const answer = await api.POST("/v1/site-imports/{importId}/join-plots", {
        params: ifMatch(draft),
        body: { places },
      });
      return reviewOutcome(answer);
    },

    async keepSharedLand(draft, places, keptBy) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/keep-shared-land",
        { params: ifMatch(draft), body: { places, keptBy } },
      );
      return reviewOutcome(answer);
    },

    async undoRepair(draft, place, defect) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/undo-repair",
        { params: atPlace(draft, place), body: { defect } },
      );
      return reviewOutcome(answer);
    },

    async confirmMatch(draft, place, id) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/confirm-match",
        { params: atPlace(draft, place), body: { id } },
      );
      return reviewOutcome(answer);
    },

    async markAsNew(draft, place) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/mark-as-new",
        { params: atPlace(draft, place) },
      );
      return reviewOutcome(answer);
    },

    async changes(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/changes",
        { params: { path: { importId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.items as SiteChange[];
    },

    async matchCandidates(importId, landId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/match-candidates/{landId}",
        { params: { path: { importId, landId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.items as MatchCandidate[];
    },

    async givePlotSetback(draft, setback) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/plot-setback",
        { params: ifMatch(draft), body: setback },
      );
      return reviewOutcome(answer);
    },

    async describe(draft, place, description) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/describe",
        { params: atPlace(draft, place), body: description },
      );
      return reviewOutcome(answer);
    },

    async obstacleTypes() {
      const { data, error, response } = await api.GET("/v1/obstacle-types");
      if (data === undefined) throw new ApiError(response.status, error);
      return data as ObstacleTypes;
    },

    async checkShape(type, geometry) {
      const { data, error, response } = await api.POST(
        "/v1/obstacle-types/{type}/check-shape",
        { params: { path: { type } }, body: { geometry } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.problem;
    },

    async addObstacle(draft, type, geometry) {
      const answer = await api.POST("/v1/site-imports/{importId}/obstacles", {
        params: ifMatch(draft),
        body: { type, geometry },
      });
      const outcome = reviewOutcome({ ...answer, data: answer.data?.import });
      return outcome.ok ? { ...outcome, place: answer.data?.place } : outcome;
    },

    async redrawObstacle(draft, place, geometry) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/redraw",
        { params: atPlace(draft, place), body: { geometry } },
      );
      return reviewOutcome(answer);
    },

    async removeObstacle(draft, place) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/remove",
        { params: atPlace(draft, place) },
      );
      return reviewOutcome(answer);
    },

    async bringBackObstacle(draft, place) {
      const answer = await api.POST(
        "/v1/site-imports/{importId}/shapes/{place}/bring-back",
        { params: atPlace(draft, place) },
      );
      return reviewOutcome(answer);
    },

    async confirm(draft) {
      const { data, error, response } = await api.POST(
        "/v1/site-imports/{importId}/confirm",
        { params: ifMatch(draft) },
      );
      if (data !== undefined) return { ok: true, site: data as Site };
      return confirmOutcome(error, response);
    },

    async discard(draft) {
      const answer = await api.POST("/v1/site-imports/{importId}/discard", {
        params: ifMatch(draft),
      });
      return reviewOutcome(answer);
    },

    async site(projectId) {
      const { data, error, response } = await api.GET(
        "/v1/projects/{projectId}/site",
        { params: { path: { projectId } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as Site;
    },

    async remove({ siteId, version, discards }) {
      const { error, response } = await api.DELETE("/v1/sites/{siteId}", {
        params: {
          path: { siteId },
          header: { "If-Match": `"${String(version)}"` },
          query: { discards },
        },
      });
      if (response.ok) return { ok: true };
      const code = problemCode(error);
      if (
        response.status === 412 ||
        (response.status === 409 && code === "draft-not-named")
      )
        return { ok: false, reason: "changed" };
      if (
        response.status === 404 ||
        (response.status === 409 && code === "project-archived")
      )
        return { ok: false, reason: "closed" };
      if (response.status === 403) return { ok: false, reason: "denied" };
      throw new ApiError(response.status, error);
    },

    async revisions(siteId) {
      const { data, error, response } = await api.GET(
        "/v1/sites/{siteId}/revisions",
        { params: { path: { siteId } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.items as SiteRevisionSummary[];
    },

    async revision(siteId, number) {
      const { data, error, response } = await api.GET(
        "/v1/sites/{siteId}/revisions/{number}",
        { params: { path: { siteId, number } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as SiteRevision;
    },

    async preview(siteId, number) {
      const { data, error, response } = await api.GET(
        "/v1/sites/{siteId}/revisions/{number}/buildable-area-preview",
        { params: { path: { siteId, number } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data as BuildableAreaPreview;
    },

    async draftPreview(importId) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/buildable-area-preview",
        { params: { path: { importId } } },
      );
      if (response.status === 404 || response.status === 409) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as DraftBuildableAreaPreview;
    },

    async overlapAnswers(importId, [place, otherPlace]) {
      const { data, error, response } = await api.GET(
        "/v1/site-imports/{importId}/overlap-answers/{place}/{otherPlace}",
        { params: { path: { importId, place, otherPlace } } },
      );
      if ([404, 409, 422].includes(response.status)) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as OverlapAnswers;
    },

    async originalFile(siteId, number) {
      const { data, error, response } = await api.GET(
        "/v1/sites/{siteId}/revisions/{number}/original-file",
        { params: { path: { siteId, number } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data;
    },
  };
}

// The answers a person can act on become outcomes; any other is an error.

function startOutcome(
  data: SiteImport | undefined,
  error: unknown,
  response: Response,
): StartOutcome {
  if (data !== undefined) return { ok: true, import: data };
  const code = problemCode(error);
  if (response.status === 422 && isOneOf(LAND_FILE_PROBLEMS, code))
    return {
      ok: false,
      reason: "file",
      problem: code,
      limit: problemLimit(error),
    };
  if (response.status === 409 && code === "project-has-site")
    return { ok: false, reason: "has-site" };
  if (response.status === 409 && code === "project-archived")
    return { ok: false, reason: "archived" };
  if (response.status === 409 && code === "change-in-progress")
    return { ok: false, reason: "change-in-progress" };
  if (response.status === 403) return { ok: false, reason: "denied" };
  throw new ApiError(response.status, error);
}

/** The draft takes no change now: it has ended, or its project is archived. */
const CLOSED = ["site-import-closed", "project-archived"] as const;

function reviewOutcome(answer: {
  data?: unknown;
  error?: unknown;
  response: Response;
}): ReviewOutcome {
  const { data, error, response } = answer;
  if (data !== undefined) return { ok: true, import: data as SiteImport };
  // A validation problem's own code says too little: its first field's says why.
  const code = fieldProblemCode(error) ?? problemCode(error);
  if (response.status === 412) return { ok: false, reason: "stale" };
  if (response.status === 409 && isOneOf(CLOSED, code))
    return { ok: false, reason: "closed" };
  const tooMuchLand = tooMuchLandOf(error);
  if (response.status === 422 && code === "too-much-land" && tooMuchLand)
    return { ok: false, reason: "too-much-land", tooMuchLand };
  if (
    (response.status === 409 || response.status === 422) &&
    isOneOf(REVIEW_REFUSALS, code)
  )
    return {
      ok: false,
      reason: "refused",
      problem: code,
      passedOver: (error as { passedOver?: PassedOver[] } | undefined)
        ?.passedOver,
    };
  if (response.status === 403) return { ok: false, reason: "denied" };
  throw new ApiError(response.status, error);
}

function confirmOutcome(error: unknown, response: Response): ConfirmOutcome {
  const code = problemCode(error);
  if (response.status === 409 && code === "site-import-not-ready")
    return { ok: false, reason: "not-ready", blockers: blockersOf(error) };
  if (response.status === 409 && isOneOf(CLOSED, code))
    return { ok: false, reason: "closed" };
  if (response.status === 412) return { ok: false, reason: "stale" };
  if (response.status === 403) return { ok: false, reason: "denied" };
  throw new ApiError(response.status, error);
}

/** The rule that the first refused field breaks, when the problem names fields. */
function fieldProblemCode(error: unknown): string | undefined {
  const errors = (error as { errors?: { code?: string }[] } | undefined)
    ?.errors;
  return Array.isArray(errors) ? errors[0]?.code : undefined;
}

/** Whether a code is 1 of these: a code the app has no words for is an error. */
function isOneOf<T extends string>(
  codes: readonly T[],
  code: string | undefined,
): code is T {
  return (codes as readonly string[]).includes(code ?? "");
}

function problemLimit(error: unknown): number | undefined {
  const limit = (error as { limit?: unknown }).limit;
  return typeof limit === "number" ? limit : undefined;
}

/** The figures of a problem about too much land. The app's words need both. */
const tooMuchLandOf = (error: unknown) =>
  (error as { tooMuchLand?: TooMuchLand } | undefined)?.tooMuchLand;

function blockersOf(error: unknown) {
  const problems = (error as { problems?: unknown }).problems;
  return Array.isArray(problems) ? (problems as Blocker[]) : [];
}

// The size rule's limit, when the upload broke it.
function sizeLimit(error: unknown): number | undefined {
  const errors = (error as { errors?: unknown } | undefined)?.errors;
  if (!Array.isArray(errors)) return undefined;
  const size = (
    errors as { field?: string; code?: string; limit?: number }[]
  ).find((it) => it.field === "sizeBytes" && it.code === "too-large");
  return size?.limit;
}
