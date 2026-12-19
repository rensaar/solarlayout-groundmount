import type { Plural } from "../../lib/words";
import type { ObstacleType, ShapeUse } from "../site-map";

interface Panel {
  title: string;
  body: string;
}

/** The part of the app's catalog that the problems and their fixes show. */
export interface FixWords {
  fix: {
    show: string;
    openBoundary: Panel & { undone: string; action: string };
    crossing: Panel & {
      undone: string;
      choice: string;
      keep: string;
      larger: string;
      action: string;
    };
    repairDone: { gap: string; loop: string; hole: string; undo: string };
    proposedMatch: Panel & {
      bodyDistance: string;
      confirm: string;
      another: string;
      markAsNew: string;
    };
    choosingMatch: Panel & {
      bodyDistance: string;
      cancel: string;
    };
    joinedPlot: Panel & { accept: string; change: string; leaveOut: string };
    other: {
      tooFewCorners: Panel;
      holeCannotBeCut: Panel;
      holeCutUndone: Panel;
      loopInAHole: Panel & { noArea: Panel };
      unknown: Panel;
    };
  };
  details: { leaveOut: string };
}

/** Why a line's voltage is to check. */
export interface VoltageWords {
  voltageNotKnown: Panel;
  voltageAboveTable: Panel;
}

/** The part of the app's catalog that the details show. */
export interface ShapeDetailsWords {
  details: {
    label: string;
    none: { title: string; body: string };
    selected: string;
    mixed: string;
    zoomTo: string;
    zoomToSelection: string;
    head: { separator: string };
    joinedFrom: string;
    kind: { area: string; line: string; point: string };
    lineParts: Plural;
    use: string;
    plot: string;
    obstacle: string;
    leaveOut: string;
    notMarked: string;
    notMarkedMany: string;
    onlyLeaveOut: string;
    markOff: { pointNotPlot: string; joinedPointsPlotOnly: string };
    problems: string;
    plots: Plural;
    obstacles: Plural;
    name: string;
    area: string;
    areaInFile: string;
    forInformation: string;
    perimeter: string;
    overlaps: string;
    noStop: string;
    type: string;
    chooseType: string;
    height: string;
    width: string;
    optional: string;
    /** The steps of a number. */
    increase: string;
    decrease: string;
    widthHelp: string;
    voltage: string;
    notKnown: string;
    voltageNotKnown: string;
    current: string;
    currents: { AC: string; DC: string };
    typeCleared: { text: string; apply: Plural; were: Plural };
    cleared: {
      voltage: string;
      voltageNotKnown: string;
      current: string;
      width: string;
    };
    undo: string;
  };
  shape: {
    use: Record<ShapeUse, string>;
    type: Record<ObstacleType, string>;
  };
  fix: VoltageWords;
  /** An obstacle's type in a sentence: "canal". */
  map: { say: { obstacle: Record<ObstacleType, string> } };
}
