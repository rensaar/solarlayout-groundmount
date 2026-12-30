// A project's site and the imports it comes from, as the backend reports them
// (contracts/site.yaml). Types only: the backend reads the files, finds the
// defects, matches the shapes and decides whether a draft can be confirmed
// (web/CLAUDE.md).

/** A length in metres, the unit the API speaks (SI). */
export interface Length {
  value: number;
  unit: "m";
}

/** A horizontal area in square metres (SI). */
export interface Area {
  value: number;
  unit: "m2";
}

/** A voltage in volts (SI). */
export interface Voltage {
  value: number;
  unit: "V";
}

/** Longitude, then latitude, in degrees, in WGS 84. */
export type Position = [number, number];

/** A GeoJSON geometry, of the kinds a land file holds. */
export type Geometry =
  | { type: "Point"; coordinates: Position }
  | { type: "LineString"; coordinates: Position[] }
  | { type: "MultiLineString"; coordinates: Position[][] }
  | { type: "Polygon"; coordinates: Position[][] };

export type ShapeKind = "point" | "line" | "area";
export type Mark = "plot" | "obstacle" | "left-out";
export type ObstacleType =
  | "tree"
  | "building"
  | "water-body"
  | "stream"
  | "canal"
  | "road"
  | "transmission-line"
  | "other";
/**
 * Why a line's voltage is to check: it is not known, or it is above the
 * highest of the line's own kind, AC or DC, in the default setbacks. Absent
 * when there is nothing to check.
 */
export type VoltageToCheck = "not-known" | "above-table";

/** A fact that only some obstacle types take. */
export type ObstacleFact =
  "height" | "canopy-width" | "line-voltage" | "line-current" | "width";
export type LineCurrent = "ac" | "dc";
export type DefectKind = "gap" | "self-crossing" | "crossing-hole" | "other";
export type OtherReason =
  "too-few-corners" | "hole-cannot-be-cut" | "loop-in-a-hole";
export type DefectState = "open" | "undone" | "repaired" | "resolved";
export type ImportState = "draft" | "confirmed" | "discarded";
export type ChangeKind = "added" | "removed" | "corrected" | "unchanged";

/** What stops a draft from being confirmed. The backend decides. */
export type BlockerKind =
  | "open-defect"
  | "no-type"
  | "no-plot"
  | "plots-overlap"
  | "out-of-date"
  | "too-much-land";

/**
 * The land that is ticked and not chosen yet: suggested outlines by number,
 * and shapes by place. The 2 together are all of the land.
 */
export interface TickedPlots {
  numbers: number[];
  places: number[];
}

/** Plots with more land together than the area limit, a setting of the platform. */
export interface TooMuchLand {
  area: Area;
  limit: Area;
}

export interface Blocker {
  kind: BlockerKind;
  count: number;
  /** For too-much-land: how large the land is. */
  tooMuchLand?: TooMuchLand;
}

/** What is good to know before confirming. It never stops it. */
export type NoticeKind =
  | "unmarked"
  | "split-plot"
  | "beside-plot"
  | "line-to-check"
  | "setback-to-check"
  | "joined-plot"
  | "removed";

/** The backend's answer to "can this draft be confirmed?", with a count of each kind. */
export interface Readiness {
  blockers: Blocker[];
  notices: { kind: NoticeKind; count: number }[];
}

export interface Defect {
  kind: DefectKind;
  state: DefectState;
  gap?: Length;
  loop?: Area;
  outside?: Area;
  reason?: OtherReason;
  /** The widest gap closed without asking. Only a gap has it. */
  gapLimit?: Length;
  /** The largest loop removed without asking: for a self-crossing, or a loop in a hole when a loop is the cause. */
  loopLimit?: Area;
  /** Where a boundary is open or crosses itself, as a point. */
  location?: Geometry;
}

export interface OriginalFile {
  name: string;
  sizeBytes: number;
  sha256: string;
  type: "kml" | "kmz";
}

/** Where a draft or a revision came from. */
export interface Source {
  date: string;
  addedBy: string;
  file?: OriginalFile;
  editedFrom?: number;
  coordinateSystem?: string;
  accuracy?: Length;
  surveyDate?: string;
}

export interface ObstacleDescription {
  type?: ObstacleType;
  lineVoltage?: Voltage;
  lineCurrent?: LineCurrent;
  height?: Length;
  /** For a tree that is a point. */
  canopyWidth?: Length;
  width?: Length;
}

/** A match with a plot or an obstacle of the current site. */
export interface Match {
  id: string;
  /** For a plot or obstacle that is an area: how much of it the shape covers, from 0 to 1. */
  overlap?: number;
  /** For an obstacle that is a line or a point: how far the shape lies from it. */
  distance?: Length;
}

/** A shape that may be a plot or obstacle, with exactly 1 of its overlap or its distance. */
export interface MatchCandidate {
  place: number;
  overlap?: number;
  distance?: Length;
}

/** What confirming an import does to 1 plot or obstacle of the revision it started from, or 1 that it adds. */
export interface SiteChange {
  kind: "added" | "removed" | "corrected" | "unchanged";
  mark: "plot" | "obstacle";
  name?: string;
  /** Absent for an added one. */
  id?: string;
  /** Absent for a removed one. */
  place?: number;
  corrected: ("shape" | "name" | "facts" | "setback")[];
  /** For a plot whose shape is corrected. */
  areaBefore?: Area;
  /** Absent while its boundary has an open defect. */
  areaAfter?: Area;
  /** A removed obstacle that was added by hand and is not on the new land. */
  dropped?: boolean;
}

/** 1 of the parts a boundary that crosses itself falls into, with its area as a plot. */
export interface Part {
  geometry: Geometry;
  area: Area;
}

/** What is done and what is left in a draft from a file. The backend counts it. */
export interface ImportProgress {
  /** Whether a suggested obstacle still waits for the user. */
  obstaclesSuggested: boolean;
  /** Areas that may be a boundary once the user resolves their defect, the largest first. */
  areasToFix: { place: number; name?: string }[];
  /** The plots with an open defect, in the file's order. They are not questions. */
  plotsToFix: { place: number; name?: string }[];
  boundaryDone: boolean;
  /** Whether the user said that the obstacles are complete, for the plots as they are now. */
  obstaclesChecked: boolean;
  /** The places of the obstacles that they are about. */
  questionsOpen: number[];
  questionsAnswered: number;
  readyToConfirm: boolean;
}

/** An import: a draft from a land file or from the current revision. */
export interface SiteImport {
  id: string;
  projectId: string;
  siteId?: string;
  startedFrom?: number;
  /** No plot of the file matched the site's as the draft started. Absent without a site, and for an edit of it. */
  differentLand?: boolean;
  state: ImportState;
  source: Source;
  changes?: {
    added: number;
    removed: number;
    corrected: number;
    unchanged: number;
    /** The site's plot setback, when the import changes it. */
    plotSetback?: { before: Length; after: Length };
  };
  /** The setback from the boundary of the plots, which every plot without its own follows. */
  plotSetback: SiteSetback;
  /** The user gave it, and it is larger than any default. */
  plotSetbackToCheck: boolean;
  notShown: {
    kind: "image-overlay" | "model" | "track" | "link";
    name?: string;
  }[];
  /** The land that 2 plots share, those to solve first, each with the largest first. */
  overlaps: Overlap[];
  /** The plots that the user joined because they overlapped. */
  joinedPlots: { place: number; from: number[] }[];
  /** Absent for a draft from the current revision, which has no steps. */
  progress?: ImportProgress;
  /** The plots' total area. Absent while there is no plot, or while a plot has an open defect. */
  areaOfPlots?: Area;
  canUndo: boolean;
  canRedo: boolean;
  /** Going back discards the draft without a question: nothing was changed in it. */
  endsWhenLeft: boolean;
  /** Something is different from how the draft started, without what the import fixed itself. */
  changedByUser: boolean;
  /** How many obstacles added by hand are left out, as they are not on the new land. Absent while there is no plot, and in a draft without a file. */
  droppedObstacles?: number;
  /** How many outlines the import suggests as plots, accepted or not. */
  suggestedOutlines: number;
  /** The places of the transmission lines whose voltage is not known, or is above the highest in the default setbacks. */
  linesToCheck: number[];
  /** The fewest points that can be joined into a plot. */
  fewestPointsToJoin: number;
  /** Only on the answer to a change of a draft from the current revision. */
  changed?: ChangedFacts;
  readiness: Readiness;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * What happened to the land that 2 plots share: the user has to solve it, the
 * import gave a strip to 1 of them, 1 of them has it in the current revision,
 * or the user said which one keeps it.
 */
export type OverlapState =
  "to-solve" | "strip-fixed" | "kept-as-now" | "answered";

/** Land that 2 plots share, as the file draws them. */
export interface Overlap {
  places: [number, number];
  state: OverlapState;
  area: Area;
  /** 1 polygon for each place where they overlap. */
  land: Geometry[];
  /** Those of the 2 that can keep it without the other one being cut into pieces. */
  canKeep: number[];
  /** Absent while it is to be solved. */
  keptBy?: number;
}

/** 1 answer for 2 plots that overlap, and what they become with it. */
export interface OverlapAnswer {
  kind: "keep" | "join" | "leave-out";
  /** The plot that keeps the land, the larger one of 2 that are joined, or the one that is left out. */
  place: number;
  appliesNow: boolean;
  /** A joined plot has no place yet. */
  plots: { place?: number; area: Area; geometry: Geometry }[];
  /** Those of the 2 that are no plot any more. */
  gone: number[];
}

/** What the user can do with 2 plots that overlap, at 1 version of the draft. */
export interface OverlapAnswers {
  version: number;
  places: [number, number];
  /** All the land that an answer is about. */
  area: Area;
  land: Geometry[];
  /** The plot that lies inside the other one, when 1 does. */
  inside?: number;
  /** Those that cannot keep it, because the other one would be cut in 2. */
  cannotKeep: number[];
  /** In the order to offer them. */
  answers: OverlapAnswer[];
}

/** An import in a list of a project's imports. */
export interface SiteImportOverview {
  id: string;
  startedFrom?: number;
  state: ImportState;
  source: Source;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** 1 shape of a draft, with its facts. */
export interface DraftShape {
  place: number;
  name?: string;
  /** What the file calls a matched shape, which has the name of its plot or obstacle. */
  nameInFile?: string;
  folder: string[];
  kind: ShapeKind;
  /** The obstacle type that its name stands for. It is a hint, and may be wrong. */
  namedType?: ObstacleType;
  mark?: Mark;
  /** For an obstacle: where it came from. */
  origin?: "file" | "by-hand";
  /** Whether it can be removed from the site. */
  removable?: boolean;
  joinedFrom: number[];
  /** The area the file states, as the file writes it. */
  /** Absent while the boundary has an open defect, with its perimeter. */
  measuredArea?: Area;
  measuredPerimeter?: Length;
  /** For a line that is not marked as a plot. */
  measuredLength?: Length;
  obstacle?: ObstacleDescription;
  /** For an obstacle that takes a height. One of 0 was not given. */
  heightGiven?: boolean;
  match?: Match;
  /** For a joined plot: from its last point back to its first. */
  closingLength?: Length;
  voltageToCheck?: VoltageToCheck;
  /** What its setback is for while its own voltage is not known. */
  assumedVoltage?: Voltage;
  /** For a plot, and for an obstacle with a type. */
  setback?: SiteSetback;
  /** For an obstacle: whether its shape can be moved or drawn again. */
  redrawable?: boolean;
  /** Whether it can be joined with others into a plot. */
  joinable: boolean;
  /** Each obstacle type it can be, with the facts it then takes. */
  factsTaken: { type: ObstacleType; facts: ObstacleFact[] }[];
  /** Why it stops the confirmation. */
  blockers: BlockerKind[];
  defects: Defect[];
  /** The marks it can take, from the backend (Q56). */
  marks: Mark[];
  /** The notices of the import's readiness about it, such as joined-plot. */
  notices: NoticeKind[];
}

/** 1 shape that a draft started with, as uploaded. It never changes. */
export interface ShapeGeometry {
  place: number;
  geometry: Geometry;
}

/** What a draft made of 1 shape, such as a joined plot's boundary. */
export interface MadeGeometry {
  place: number;
  joined?: Geometry;
  repaired?: Geometry;
  /** For a plot that shares land with another one: its shape without the land that the other one keeps. */
  keptLand?: Geometry;
  /** The parts of a boundary that crosses itself, largest first. */
  parts?: Part[];
  /** For an obstacle added by hand, its shape as it was drawn last. */
  drawn?: Geometry;
}

/** The facts of a draft's shapes, at 1 version of it, which a change may change. */
export interface DraftFacts {
  version: number;
  shapes: DraftShape[];
  madeGeometry: MadeGeometry[];
}

/** What 1 change made different in a draft's facts at `fromVersion`. */
export interface ChangedFacts {
  fromVersion: number;
  /** Each shape whose facts are not as they were, and each that the change added. */
  shapes: DraftShape[];
  /** For these shapes only. One without any here has none now. */
  madeGeometry: MadeGeometry[];
  /** The places of the shapes that the draft no longer holds. */
  takenAway: number[];
}

/** A rectangle on the map, by its edges in degrees, and whether the map shows the shapes left out. */
export interface MapArea {
  west: number;
  south: number;
  east: number;
  north: number;
  leftOut: boolean;
}

/** Which shapes a change is for. */
export type Selection =
  { places: number[] } | { folder: string[] } | { mapArea: MapArea };

/** Shapes of a selection that could not take the mark, for 1 cause. */
export interface PassedOver {
  cause:
    | "point-not-plot"
    | "too-few-corners"
    | "joined-not-obstacle"
    | "only-left-out"
    | "not-that-type";
  count: number;
}

/** An outline in the file that may be the site's boundary, the largest first. */
export interface SuggestedOutline {
  number: number;
  /** Its shape's place. Absent for a joined outline until it is accepted. */
  place?: number;
  /** What its shape is called in the draft. Absent until an unnamed one is accepted. */
  name?: string;
  folder: string[];
  /** The places of the lines it is joined from. Empty for an area. */
  joinedFrom: number[];
  area: Area;
  /** Whether its shape is marked as a plot. */
  accepted: boolean;
  /** The places of the shapes inside it that can be plots. None of them can be one together with it. */
  inside?: number[];
  /** The plot of the current revision that it is, or is a piece of. */
  match?: { id: string; name: string; piece: boolean; shapeChanged: boolean };
  geometry: Geometry;
}

/** What an import suggests as the site: its plots, and then the obstacles of the plots it has. */
export interface SiteSuggestion {
  /** The numbers of the suggested outlines to accept as plots, the largest first. */
  outlines: number[];
  /** Those of them that are the land as it is chosen now. */
  chosen: number[];
  /** In the file's order. */
  obstacles: {
    place: number;
    name: string;
    type: ObstacleType;
    /** Absent when it is not known. */
    lineVoltage?: { value: number; unit: "V" };
    voltageToCheck?: "not-known" | "above-table";
  }[];
}

/** What a value of 1 fact may be, for every type that takes it. */
export interface FactLimit {
  fact: ObstacleFact;
  required: boolean;
  /** In metres or volts. Absent for a fact that is no number. */
  lowest?: number;
  /** Whether it may be the lowest itself. */
  lowestAllowed?: boolean;
}

/** The setback of a plot or an obstacle, or of the site for all its plots. The backend says which applies. */
export interface SiteSetback {
  distance: Length;
  from: "own" | "site" | "default";
  /** What applies when the one that a person gave is taken away. */
  withoutOwn: Length;
}

/** The setback that a person gives. Without a distance, the one that was given is taken away. */
export interface GivenSetback {
  distance?: Length;
}

/** What a person says of a shape: its name, and as an obstacle its facts. Without a setback, it stays as it is. */
export interface ShapeDescription {
  name: string;
  obstacle?: ObstacleDescription;
  setback?: GivenSetback;
}

/** The types to draw, and what the facts of any obstacle may be. */
export interface ObstacleTypes {
  items: ObstacleTypeToDraw[];
  facts: FactLimit[];
  /** What a setback may be, in metres. */
  setback: { lowest: number; lowestAllowed: boolean };
  /** The voltages to choose from for a line of each kind of current. */
  lineVoltages: {
    lineCurrent: LineCurrent;
    standard: Voltage[];
    /** The one that is taken while a line's own is not known. */
    assumed?: Voltage;
  }[];
}

/** An obstacle type, with the forms that a person can draw it in. */
export interface ObstacleTypeToDraw {
  type: ObstacleType;
  waysToDraw: {
    kind: ShapeKind;
    /** The facts that an obstacle drawn this way starts with. */
    starts: {
      height?: Length;
      canopyWidth?: Length;
      lineCurrent?: LineCurrent;
    };
  }[];
}

/** Why a drawn shape cannot be used. */
export type DrawnShapeProblem =
  | "not-drawn-so"
  | "too-few-points"
  | "too-few-corners"
  | "crosses-itself"
  /** Only the line that closes the area crosses another: the next corner can put it right. */
  | "closing-line-crosses";

export interface Plot {
  id: string;
  name: string;
  area: Area;
  perimeter: Length;
  setback: SiteSetback;
  geometry: Geometry;
}

export interface Obstacle {
  id: string;
  name: string;
  type: ObstacleType;
  lineVoltage?: Voltage;
  lineCurrent?: LineCurrent;
  /** Only a tree, a building or another obstacle has one. */
  height?: Length;
  /** Whether that height was given: one of 0 was not. */
  heightGiven?: boolean;
  /** For a tree that is a point. */
  canopyWidth?: Length;
  width?: Length;
  /** For an obstacle drawn as an area. */
  area?: Area;
  /** For an obstacle drawn as a line. */
  length?: Length;
  voltageToCheck?: VoltageToCheck;
  assumedVoltage?: Voltage;
  setback: SiteSetback;
  geometry: Geometry;
}

/** A revision's figures, without its shapes. */
export interface SiteRevisionSummary {
  number: number;
  createdAt: string;
  area: Area;
  perimeter: Length;
  centroid: Geometry;
  timeZone: string;
  source: Source;
}

/** A revision, with its plots and obstacles. It never changes. */
export interface SiteRevision extends SiteRevisionSummary {
  siteId: string;
  /** What the plots' areas add up to, with shared land counted each time. */
  sumOfPlotAreas: Area;
  /** Whether plots share land, so that the sum is more than the area. */
  plotsShareLand: boolean;
  /** The setback from the boundary of the plots, which every plot without its own follows. */
  plotSetback: SiteSetback;
  plots: Plot[];
  obstacles: Obstacle[];
}

/** A project's site: its current revision. */
export interface Site {
  id: string;
  projectId: string;
  currentRevision: SiteRevisionSummary;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** The land left to build on once the default setbacks are kept. */
export interface BuildableAreaPreview {
  siteId: string;
  number: number;
  area: Area;
  shapes: Geometry[];
  /** The transmission lines whose voltage is not known, or is above the highest in the default setbacks. */
  linesToCheck: string[];
}

/** The land left to build on in a draft, as it would be saved at this version. */
export interface DraftBuildableAreaPreview {
  version: number;
  area: Area;
  shapes: Geometry[];
}

/** Where and how the browser sends a land file: 1 PUT to url, with headers. */
export interface LandFileUpload {
  key: string;
  url: string;
  headers: Record<string, string>;
  expiresAt: string;
}

/** A short-lived address of a file to download. */
export interface Download {
  url: string;
  fileName: string;
  expiresAt: string;
}

/** The plot or obstacle that a person chose on the site to change or remove, by its ID. */
export interface EditTarget {
  land: string;
  remove: boolean;
}
