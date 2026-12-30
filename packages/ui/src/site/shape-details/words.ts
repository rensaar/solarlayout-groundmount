import type { Plural } from "../../lib/words";
import type { ObstacleType, ShapeUse } from "../site-map";

interface Panel {
  title: string;
  body: string;
}

/** Why a line's voltage is to check. */
export interface VoltageWords {
  /** Not known, so the setback is for an assumed one: {voltage}. */
  voltageAssumed: Panel;
  voltageNotKnown: Panel;
  voltageAboveTable: Panel;
}

/** What every box for a number shows. */
export interface FactFieldWords {
  details: {
    mixed: string;
    /** What a screen reader says as a value is taken. */
    updated: string;
    /** The steps of a number. */
    increase: string;
    decrease: string;
  };
}

/** What a setback's box shows. */
export interface SetbackWords extends FactFieldWords {
  details: FactFieldWords["details"] & {
    setback: {
      of: Record<
        "plot" | "obstacle" | "site",
        {
          label: string;
          /** What applies without the one that was given: {value}. */
          instead: string;
        }
      >;
      /** The way back to it: "Use 6 m". */
      use: string;
      /** It is larger than any default, so the number may be a mistake. */
      toCheck: string;
      /** That it is on both sides of an obstacle drawn as a line: of the line, or of its width. */
      eachSide: Record<"line" | "width", string>;
    };
  };
}

/** The part of the app's catalog that an obstacle's facts show. */
export interface ShapeDetailsWords {
  details: SetbackWords["details"] & {
    name: string;
    type: string;
    chooseType: string;
    height: string;
    /** Beside a height that nobody gave. */
    heightNotGiven: string;
    canopyWidth: string;
    width: string;
    optional: string;
    widthHelp: string;
    voltage: {
      label: string;
      notKnown: string;
      /** Not known, with the one that is assumed: {value}. */
      assumed: string;
      another: string;
      /** The box for one that is not in the list. */
      other: string;
      value: { AC: string; DC: string };
    };
    current: string;
    currents: { AC: string; DC: string };
    typeCleared: { text: string; were: Plural };
    /** An own setback that went with the line's old voltage or current. */
    setbackCleared: string;
    cleared: {
      voltage: string;
      voltageNotKnown: string;
      current: string;
      height: string;
      canopyWidth: string;
      width: string;
      setback: string;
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
