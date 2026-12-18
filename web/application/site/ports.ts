import type {
  BlockerKind,
  BuildableAreaPreview,
  Download,
  DraftMap,
  DraftShape,
  LandFileUpload,
  Mark,
  MatchCandidates,
  NoticeKind,
  ObstacleDescription,
  Selection,
  Site,
  SiteImport,
  SiteChange,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
} from "@/domain/site";

/** The API's problem codes for a land file it cannot make a draft from. */
export const LAND_FILE_PROBLEMS = [
  "land-file-not-found",
  "land-file-unreadable",
  "land-file-has-entities",
  "land-file-too-large",
  "land-file-too-large-unpacked",
  "land-file-wrong-positions",
  "land-file-no-shape",
] as const;
export type LandFileProblem = (typeof LAND_FILE_PROBLEMS)[number];

/** How starting an import ended. The backend decides each of these. */
export type StartOutcome =
  | { ok: true; import: SiteImport }
  | {
      ok: false;
      reason: "file";
      problem: LandFileProblem;
      /** For land-file-too-large: the land file limit, in bytes. */
      limit?: number;
    }
  | { ok: false; reason: "has-site" }
  | { ok: false; reason: "change-in-progress" }
  | { ok: false; reason: "denied" };

/** The API's codes for a change that a draft refuses. */
export const REVIEW_REFUSALS = [
  "shapes-are-fixed",
  "too-few-points",
  "cannot-be-that",
  "not-an-obstacle",
  "no-such-defect",
  "no-such-match",
] as const;
export type ReviewRefusal = (typeof REVIEW_REFUSALS)[number];

/** How a change to a draft ended. */
export type ReviewOutcome =
  | { ok: true; import: SiteImport }
  | { ok: false; reason: "stale" }
  | { ok: false; reason: "closed" }
  | { ok: false; reason: "refused"; problem: ReviewRefusal }
  | { ok: false; reason: "denied" };

/** How confirming a draft ended. "not-ready" names what stops it. */
export type ConfirmOutcome =
  | { ok: true; site: Site }
  | {
      ok: false;
      reason: "not-ready";
      blockers: { kind: BlockerKind; count: number }[];
    }
  | { ok: false; reason: "stale" }
  | { ok: false; reason: "closed" }
  | { ok: false; reason: "denied" };

/** A draft, the version the caller read, so a change can say what it was made from. */
export interface DraftRef {
  importId: string;
  version: number;
}

/** Which shapes a filtered read is about: a blocker or a notice of the draft's readiness. */
export interface ShapeFilter {
  blocker?: BlockerKind;
  notice?: NoticeKind;
}

/** A project's site and its imports, in the backend, as the caller's session token names them. */
export interface SiteBackend {
  /** The largest land file accepted, in bytes, or null for a role that may not upload. */
  landFileLimit(): Promise<number | null>;
  /** Where to send a file of this name and size, or the limit it is over. */
  startUpload(
    fileName: string,
    sizeBytes: number,
  ): Promise<
    | { ok: true; upload: LandFileUpload }
    | { ok: false; reason: "too-large"; limit: number }
    | { ok: false; reason: "denied" }
  >;
  startImport(
    projectId: string,
    file: { key: string; fileName: string },
    idempotencyKey: string,
  ): Promise<StartOutcome>;
  /** Starts a draft from the site's current revision, to change names and obstacle facts. */
  startEdit(projectId: string, idempotencyKey: string): Promise<StartOutcome>;
  /** The project's 1 open draft, or null (ADR 043). */
  changeInProgress(projectId: string): Promise<SiteImportOverview | null>;
  /** The import, or null when the caller's organisation has none with this ID. */
  findImport(importId: string): Promise<SiteImport | null>;
  map(importId: string, filter?: ShapeFilter): Promise<DraftMap>;
  /** Every shape of the draft with its facts, read page by page. */
  shapes(importId: string, filter?: ShapeFilter): Promise<DraftShape[]>;
  mark(
    draft: DraftRef,
    selection: Selection,
    mark: Mark,
  ): Promise<ReviewOutcome>;
  joinPoints(draft: DraftRef, selection: Selection): Promise<ReviewOutcome>;
  resolveDefect(
    draft: DraftRef,
    place: number,
    how: { closeWithStraightLine: true } | { keepPart: number },
  ): Promise<ReviewOutcome>;
  undoRepair(
    draft: DraftRef,
    place: number,
    defect: "gap" | "self-crossing" | "crossing-hole",
  ): Promise<ReviewOutcome>;
  confirmMatch(
    draft: DraftRef,
    place: number,
    id: string,
  ): Promise<ReviewOutcome>;
  markAsNew(draft: DraftRef, place: number): Promise<ReviewOutcome>;
  /** What confirming the import does to each plot and obstacle; empty for a project with no site. */
  changes(importId: string): Promise<SiteChange[]>;
  /** The draft's shapes that may be this plot or obstacle, the likeliest first. */
  matchCandidates(importId: string, landId: string): Promise<MatchCandidates>;
  describe(
    draft: DraftRef,
    place: number,
    name: string,
    obstacle?: ObstacleDescription,
  ): Promise<ReviewOutcome>;
  confirm(draft: DraftRef): Promise<ConfirmOutcome>;
  discard(draft: DraftRef): Promise<ReviewOutcome>;
  /** The project's site, or null while it has none. */
  site(projectId: string): Promise<Site | null>;
  /** The site's revisions, newest first. */
  revisions(siteId: string): Promise<SiteRevisionSummary[]>;
  revision(siteId: string, number: number): Promise<SiteRevision | null>;
  preview(siteId: string, number: number): Promise<BuildableAreaPreview>;
  originalFile(siteId: string, number: number): Promise<Download | null>;
}
