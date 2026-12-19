import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type {
  BlockerKind,
  BuildableAreaPreview,
  Geometry,
  Download,
  DraftShape,
  NoticeKind,
  Part,
  Site,
  SiteImport,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
  ShapeKind,
  SiteChange,
  SuggestedOutline,
} from "@/domain/site";
import type { ShapeFilter, SiteBackend } from "./ports";
import { draftShapes } from "./shapes";
import type { CurrentLand } from "./view";

/** A draft under review: the import, and its shapes as the map and list show them. */
export interface Review {
  import: SiteImport;
  shapes: SiteShape[];
  /** Each shape's facts, by its id on the map: its defects, its match, its points. */
  facts: Record<string, DraftShape>;
  /** The parts of each boundary that crosses itself, by its id on the map. */
  parts: Record<string, Part[]>;
  /** The plots and obstacles of the revision the draft started from, by their ID, for its matches. */
  land: Record<string, CurrentLand>;
  /** What confirming does to each plot and obstacle, for the map's Changes view. Empty without a site. */
  changes: SiteChange[];
  /** The outlines that may be the site's boundary, largest first. */
  outlines: SuggestedOutline[];
}

/** The draft, with every shape, or null when the caller's organisation has no such import. */
export async function review(
  site: SiteBackend,
  importId: string,
): Promise<Review | null> {
  const found = await site.findImport(importId);
  if (found === null) return null;
  const { siteId, startedFrom } = found;
  const fromSite = siteId !== undefined && startedFrom !== undefined;
  const [map, from, changes, outlines] = await Promise.all([
    site.map(importId),
    fromSite ? site.revision(siteId, startedFrom) : null,
    fromSite ? site.changes(importId) : [],
    found.suggestedOutlines > 0 ? site.suggestedOutlines(importId) : [],
  ]);
  const facts = map.features.map((it) => it.properties.shape);
  return {
    import: found,
    shapes: draftShapes(map.features, found.overlaps),
    facts: Object.fromEntries(facts.map((it) => [String(it.place), it])),
    parts: Object.fromEntries(
      map.features.flatMap(({ id, properties }) =>
        properties.parts ? [[String(id), properties.parts]] : [],
      ),
    ),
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
    changes,
    outlines,
  };
}

/** What a list of a draft's shapes can be narrowed to: to resolve, or 1 blocker or notice that is about shapes. */
export type ListFilter =
  | "to-resolve"
  | Exclude<BlockerKind, "out-of-date" | "no-plot">
  | Exclude<NoticeKind, "unmarked" | "removed">
  /** The notice about unmarked shapes, which leaves out the ones inside plots. */
  | "unmarked-outside";

const BLOCKERS: readonly string[] = [
  "open-defect",
  "unanswered-match",
  "no-type",
  "no-height",
] satisfies BlockerKind[];

/**
 * The places, as ids, of the shapes behind a filter, as the backend finds
 * them. To resolve is every blocker the draft has that is about a shape.
 * Inside a plot is about 1 plot, by its place.
 */
export async function listed(
  site: SiteBackend,
  draft: SiteImport,
  filter: ListFilter,
  insidePlot?: number,
): Promise<string[]> {
  const filters: ShapeFilter[] =
    insidePlot !== undefined
      ? [{ insidePlot }]
      : filter === "to-resolve"
        ? draft.readiness.blockers
            .filter((it) => BLOCKERS.includes(it.kind))
            .map((it) => ({ blocker: it.kind }))
        : BLOCKERS.includes(filter)
          ? [{ blocker: filter as BlockerKind }]
          : [
              {
                notice:
                  filter === "unmarked-outside"
                    ? "unmarked"
                    : (filter as NoticeKind),
              },
            ];
  const maps = await Promise.all(filters.map((it) => site.map(draft.id, it)));
  const places = new Set(
    maps.flatMap((map) => map.features.map((it) => it.id)),
  );
  return [...places].map(String);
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
