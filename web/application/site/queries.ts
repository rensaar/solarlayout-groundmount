import type {
  BuildableAreaPreview,
  Geometry,
  Download,
  Site,
  SiteImport,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
  SiteSuggestion,
  ShapeKind,
} from "@/domain/site";
import type { SiteBackend } from "./ports";
import {
  comparesWithSite,
  type CurrentLand,
  hasSteps,
  type Review,
  type ReviewNow,
} from "./view";

/** The draft, with every shape, or null when the caller's organisation has no such import. */
export async function review(
  site: SiteBackend,
  importId: string,
): Promise<Review | null> {
  const found = await site.findImport(importId);
  if (found === null) return null;
  const { siteId, startedFrom } = found;
  const compares = comparesWithSite(found);
  const [geometry, from, now] = await Promise.all([
    site.geometry(importId),
    compares && siteId !== undefined && startedFrom !== undefined
      ? site.revision(siteId, startedFrom)
      : null,
    reread(site, importId, {
      import: false,
      changes: compares,
      outlines: found.suggestedOutlines > 0,
      suggestion: hasSteps(found),
    }),
  ]);
  return {
    now: { ...now, import: found },
    geometry,
    land: Object.fromEntries([
      ...(from?.plots ?? []).map((it) => [
        it.id,
        { name: it.name, geometry: it.geometry, use: "plot", kind: "area" },
      ]),
      ...(from?.obstacles ?? []).map((it) => [
        it.id,
        {
          name: it.name,
          geometry: it.geometry,
          use: "obstacle",
          kind: kindOf(it.geometry),
        },
      ]),
    ]) as Record<string, CurrentLand>,
    ...(from ? { from: { number: from.number, area: from.area } } : {}),
  };
}

const NO_SUGGESTION: SiteSuggestion = { outlines: [], obstacles: [] };

/** What to read again beside the facts. A change answers with its import, so that is read only after a refusal. */
export interface Reread {
  import: boolean;
  changes: boolean;
  outlines: boolean;
  suggestion: boolean;
}

/** The draft after a change, without the geometry it started with. The import is null when it was not asked for, or is gone. */
export async function reread(
  site: SiteBackend,
  importId: string,
  also: Reread,
): Promise<Omit<ReviewNow, "import"> & { import: SiteImport | null }> {
  const [found, facts, changes, outlines, suggestion] = await Promise.all([
    also.import ? site.findImport(importId) : null,
    site.facts(importId),
    also.changes ? site.changes(importId) : [],
    also.outlines ? site.suggestedOutlines(importId) : [],
    also.suggestion ? site.suggestion(importId) : NO_SUGGESTION,
  ]);
  return { import: found, facts, changes, outlines, suggestion };
}

/** The largest land file accepted, in bytes, or null for a role that may not upload. */
export async function landFileLimit(site: SiteBackend): Promise<number | null> {
  return site.landFileLimit();
}

/** The project's 1 open draft, or null (ADR 043). */
export async function changeInProgress(
  site: SiteBackend,
  projectId: string,
): Promise<SiteImportOverview | null> {
  return site.changeInProgress(projectId);
}

/** A project's site and its current revision, or null while it has none. */
export async function projectSite(
  site: SiteBackend,
  projectId: string,
): Promise<{ site: Site; revision: SiteRevision } | null> {
  const found = await site.site(projectId);
  if (found === null) return null;
  const revision = await site.revision(found.id, found.currentRevision.number);
  if (revision === null) return null;
  return { site: found, revision };
}

/** The site's revisions, newest first. */
export async function revisions(
  site: SiteBackend,
  siteId: string,
): Promise<SiteRevisionSummary[]> {
  return site.revisions(siteId);
}

/** 1 revision, or null when the site has no such number. */
export async function revision(
  site: SiteBackend,
  siteId: string,
  number: number,
): Promise<SiteRevision | null> {
  return site.revision(siteId, number);
}

/** The land left to build on in a revision, once the default setbacks are kept. */
export async function preview(
  site: SiteBackend,
  siteId: string,
  number: number,
): Promise<BuildableAreaPreview> {
  return site.preview(siteId, number);
}

/** A short-lived address of the file a revision came from, or null when it came from none. */
export async function originalFile(
  site: SiteBackend,
  siteId: string,
  number: number,
): Promise<Download | null> {
  return site.originalFile(siteId, number);
}

/** What the site page shows: the current revision, its history and its buildable-area preview. */
export interface SitePage {
  site: Site;
  revision: SiteRevision;
  revisions: SiteRevisionSummary[];
  preview: BuildableAreaPreview;
}

/** The site page's reads, or null while the project has no site. */
export async function sitePage(
  site: SiteBackend,
  projectId: string,
): Promise<SitePage | null> {
  const current = await projectSite(site, projectId);
  if (current === null) return null;
  const { id } = current.site;
  const [history, buildable] = await Promise.all([
    site.revisions(id),
    site.preview(id, current.revision.number),
  ]);
  return { ...current, revisions: history, preview: buildable };
}

/** What a project page shows of its land: the site, the change in progress, and the upload's limit. */
export interface Land {
  current: { site: Site; revision: SiteRevision } | null;
  inProgress: SiteImportOverview | null;
  /** Null for a role that may not upload. */
  limit: number | null;
}

export async function land(
  site: SiteBackend,
  projectId: string,
): Promise<Land> {
  const [current, inProgress, limit] = await Promise.all([
    projectSite(site, projectId),
    site.changeInProgress(projectId),
    site.landFileLimit(),
  ]);
  return { current, inProgress, limit };
}

// How an obstacle is drawn, from its geometry.
function kindOf(geometry: Geometry): ShapeKind {
  switch (geometry.type) {
    case "Point":
      return "point";
    case "LineString":
    case "MultiLineString":
      return "line";
    default:
      return "area";
  }
}
