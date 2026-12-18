import type { SiteShape } from "@rensaar/ui/map";
import type {
  BuildableAreaPreview,
  Download,
  Site,
  SiteImport,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
} from "@/domain/site";
import type { ShapeFilter, SiteBackend } from "./ports";
import { draftShapes } from "./shapes";
import { latestDrafts } from "./view";

/** A draft under review: the import, and its shapes as the map and list show them. */
export interface Review {
  import: SiteImport;
  shapes: SiteShape[];
  /** The places a filter of the readiness is about, when one is chosen. */
  filtered?: string[];
}

/** The draft, with every shape, or null when the caller's organisation has no such import. */
export async function review(
  site: SiteBackend,
  importId: string,
  filter?: ShapeFilter,
): Promise<Review | null> {
  const found = await site.findImport(importId);
  if (found === null) return null;
  const [map, facts, only] = await Promise.all([
    site.map(importId),
    site.shapes(importId),
    filter?.blocker || filter?.notice ? site.map(importId, filter) : undefined,
  ]);
  return {
    import: found,
    shapes: draftShapes(map.features, facts, found.overlaps),
    filtered: only?.features.map((it) => String(it.properties.place)),
  };
}

/** The largest land file accepted, in bytes, or null for a role that may not upload. */
export async function landFileLimit(site: SiteBackend): Promise<number | null> {
  return site.landFileLimit();
}

/** The project's imports, newest first. */
export async function imports(
  site: SiteBackend,
  projectId: string,
): Promise<SiteImportOverview[]> {
  return site.imports(projectId);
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

/** What a project page shows of its land: the site, the drafts to come back to, and the upload's limit. */
export interface Land {
  current: { site: Site; revision: SiteRevision } | null;
  drafts: SiteImportOverview[];
  /** Null for a role that may not upload. */
  limit: number | null;
}

export async function land(
  site: SiteBackend,
  projectId: string,
): Promise<Land> {
  const [current, all, limit] = await Promise.all([
    projectSite(site, projectId),
    site.imports(projectId),
    site.landFileLimit(),
  ]);
  return { current, drafts: latestDrafts(all), limit };
}
