import type {
  Blocker,
  BuildableAreaPreview,
  DraftBuildableAreaPreview,
  Download,
  DraftFacts,
  DrawnShapeProblem,
  Geometry,
  LandFileUpload,
  MapArea,
  Mark,
  MatchCandidate,
  GivenSetback,
  ShapeDescription,
  ObstacleType,
  ObstacleTypes,
  PassedOver,
  Selection,
  Site,
  SiteImport,
  SiteChange,
  SiteImportOverview,
  SiteRevision,
  SiteRevisionSummary,
  ShapeGeometry,
  SiteSuggestion,
  SuggestedOutline,
  TickedPlots,
  TooMuchLand,
  OverlapAnswers,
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
  | { ok: false; reason: "archived" }
  | { ok: false; reason: "change-in-progress" }
  | { ok: false; reason: "denied" };

/** The API's codes for a change that a draft refuses. */
export const REVIEW_REFUSALS = [
  "shapes-are-fixed",
  "too-few-points",
  "cannot-be-that",
  "not-positive",
  "not-an-obstacle",
  "shape-from-a-file",
  "no-such-defect",
  "no-such-match",
  "no-such-outline",
  "no-such-suggestion",
  "plots-do-not-overlap",
  "cannot-keep-shared-land",
  "nothing-to-undo",
  "nothing-to-redo",
] as const;
export type ReviewRefusal = (typeof REVIEW_REFUSALS)[number];

/** The places of 2 plots. */
export type PlotPair = [number, number];

/** How a change to a draft ended. */
export type ReviewOutcome =
  | {
      ok: true;
      import: SiteImport;
      /** After marking: the shapes that could not take the mark, by cause. */
      passedOver?: PassedOver[];
      /** After adding an obstacle: its place in the draft. */
      place?: number;
    }
  | { ok: false; reason: "stale" }
  /** The draft has ended, or its project is archived. */
  | { ok: false; reason: "closed" }
  | {
      ok: false;
      reason: "refused";
      problem: ReviewRefusal;
      /** For a mark that none of the shapes can take: why, by cause. */
      passedOver?: PassedOver[];
    }
  /** The plots would have too much land. The draft did not change. */
  | { ok: false; reason: "too-much-land"; tooMuchLand: TooMuchLand }
  | { ok: false; reason: "denied" };

/** How confirming a draft ended. "not-ready" names what stops it. */
export type ConfirmOutcome =
  | { ok: true; site: Site }
  | {
      ok: false;
      reason: "not-ready";
      blockers: Blocker[];
    }
  | { ok: false; reason: "stale" }
  | { ok: false; reason: "closed" }
  | { ok: false; reason: "denied" };

/** How removing a site ended. */
export type RemoveOutcome =
  | { ok: true }
  /** The site changed, or a draft is open that the person was not told of. */
  | { ok: false; reason: "changed" }
  /** The site is gone already, or its project is archived. */
  | { ok: false; reason: "closed" }
  | { ok: false; reason: "denied" };

/** A site, the version the caller read, and the draft that the person was told ends with it. */
export interface Removal {
  siteId: string;
  version: number;
  discards?: string;
}

/** A draft, the version the caller read, so a change can say what it was made from. */
export interface DraftRef {
  importId: string;
  version: number;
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
  /** Starts a draft from the site's current revision, to change it without a file. */
  startEdit(projectId: string, idempotencyKey: string): Promise<StartOutcome>;
  /** The project's 1 open draft, or null (ADR 043). */
  changeInProgress(projectId: string): Promise<SiteImportOverview | null>;
  /** The import, or null when the caller's organisation has none with this ID. */
  findImport(importId: string): Promise<SiteImport | null>;
  /** Every shape that the draft started with, as uploaded: it never changes, so it is read once. */
  geometry(importId: string): Promise<ShapeGeometry[]>;
  /** The facts of every shape of the draft in 1 read. */
  facts(importId: string): Promise<DraftFacts>;
  /** The places of the shapes that a map area selects. */
  shapesInMapArea(importId: string, area: MapArea): Promise<number[]>;
  /** Whether the ticked plots would have too much land. It changes nothing. */
  checkLand(
    importId: string,
    ticked: TickedPlots,
  ): Promise<TooMuchLand | undefined>;
  /** The outlines that may be the site's boundary, largest first. */
  suggestedOutlines(importId: string): Promise<SuggestedOutline[]>;
  /** Which of them are the site, and the obstacles of its plots. */
  suggestion(importId: string): Promise<SiteSuggestion>;
  /** Marks the suggested obstacles at these places, and leaves the others out. */
  acceptObstacles(draft: DraftRef, places: number[]): Promise<ReviewOutcome>;
  /** Marks these suggested outlines as plots, by their numbers. */
  acceptOutlines(draft: DraftRef, numbers: number[]): Promise<ReviewOutcome>;
  /** Marks the selected shapes. Obstacles may get their type in the same change. */
  mark(
    draft: DraftRef,
    selection: Selection,
    mark: Mark,
    type?: ObstacleType,
  ): Promise<ReviewOutcome>;
  /** Takes back the draft's last change. */
  undo(draft: DraftRef): Promise<ReviewOutcome>;
  /** Makes the last change that was undone again. */
  redo(draft: DraftRef): Promise<ReviewOutcome>;
  /** The user says that the obstacles are complete, also when there is none. */
  checkObstacles(draft: DraftRef): Promise<ReviewOutcome>;
  joinPoints(draft: DraftRef, selection: Selection): Promise<ReviewOutcome>;
  resolveDefect(
    draft: DraftRef,
    place: number,
    how: { closeWithStraightLine: true } | { keepPart: number },
  ): Promise<ReviewOutcome>;
  joinPlots(draft: DraftRef, places: PlotPair): Promise<ReviewOutcome>;
  keepSharedLand(
    draft: DraftRef,
    places: PlotPair,
    keptBy: number,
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
  /** What confirming the import does to each plot and obstacle. */
  changes(importId: string): Promise<SiteChange[]>;
  /** The draft's shapes that may be this plot or obstacle, the likeliest first. */
  matchCandidates(importId: string, landId: string): Promise<MatchCandidate[]>;
  describe(
    draft: DraftRef,
    place: number,
    description: ShapeDescription,
  ): Promise<ReviewOutcome>;
  /** Gives the site 1 setback for all its plots, or takes it away. */
  givePlotSetback(
    draft: DraftRef,
    setback: GivenSetback,
  ): Promise<ReviewOutcome>;
  /** Every obstacle type with its ways to draw, in the order to list them. */
  obstacleTypes(): Promise<ObstacleTypes>;
  /** Why a shape, as drawn so far, cannot be used for an obstacle of this type. Undefined when it can. */
  checkShape(
    type: ObstacleType,
    geometry: Geometry,
  ): Promise<DrawnShapeProblem | undefined>;
  /** Adds an obstacle that a person drew. */
  addObstacle(
    draft: DraftRef,
    type: ObstacleType,
    geometry: Geometry,
  ): Promise<ReviewOutcome>;
  /** Gives an obstacle that was added by hand a new shape. It keeps its name and type. */
  redrawObstacle(
    draft: DraftRef,
    place: number,
    geometry: Geometry,
  ): Promise<ReviewOutcome>;
  /** Removes the obstacle from the draft. It can be brought back until the draft is confirmed. */
  removeObstacle(draft: DraftRef, place: number): Promise<ReviewOutcome>;
  /** Brings a removed obstacle back, with the name and facts it had. */
  bringBackObstacle(draft: DraftRef, place: number): Promise<ReviewOutcome>;
  confirm(draft: DraftRef): Promise<ConfirmOutcome>;
  discard(draft: DraftRef): Promise<ReviewOutcome>;
  /** The project's site, or null while it has none. */
  site(projectId: string): Promise<Site | null>;
  /** Removes the site, with the draft that the removal names. */
  remove(removal: Removal): Promise<RemoveOutcome>;
  /** The site's revisions, newest first. */
  revisions(siteId: string): Promise<SiteRevisionSummary[]>;
  revision(siteId: string, number: number): Promise<SiteRevision | null>;
  preview(siteId: string, number: number): Promise<BuildableAreaPreview>;
  /** Null when the draft has none now: it cannot be saved as it is, is closed or is not there. */
  draftPreview(importId: string): Promise<DraftBuildableAreaPreview | null>;
  /** Null when the 2 are not plots that overlap now, or the draft is closed or not there. */
  overlapAnswers(
    importId: string,
    places: PlotPair,
  ): Promise<OverlapAnswers | null>;
  originalFile(siteId: string, number: number): Promise<Download | null>;
}
