import type { Plural } from "../../lib/words";
import type { ObstacleType, ShapeUse } from "../site-map";

interface Panel {
  title: string;
  body: string;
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
    canopyWidth: string;
    width: string;
    optional: string;
    /** The steps of a number. */
    increase: string;
    decrease: string;
    widthHelp: string;
    voltage: string;
    notKnown: string;
    voltageNotKnown: string;
    voltageHelp: string;
    current: string;
    currents: { AC: string; DC: string };
    typeCleared: { text: string; were: Plural };
    cleared: {
      voltage: string;
      voltageNotKnown: string;
      current: string;
      height: string;
      canopyWidth: string;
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
