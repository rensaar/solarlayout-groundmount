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

/** The part of the app's catalog that an obstacle's facts show. */
export interface ShapeDetailsWords {
  details: {
    mixed: string;
    name: string;
    /** What a screen reader says as a value is taken. */
    updated: string;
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
    voltageHelp: string;
    voltageEmpty: string;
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
