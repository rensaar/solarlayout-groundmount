import type { Plural } from "../../lib/words";
import type { ObstacleType } from "../site-map";

export type WizardStepId = "boundary" | "obstacles" | "questions" | "check";

/** The parts of the app's catalog that the wizard's components show. */
export interface WizardFrameWords {
  review: { title: string; more: string; discardMenu: string };
  wizard: {
    steps: Record<WizardStepId, string> & {
      label: string;
      /** Read after a finished step's name. */
      done: string;
      at: string;
      state: { done: string; current: string; locked: string };
      close: string;
    };
    undo: string;
    redo: string;
    working: string;
  };
}

export interface BoundaryWords {
  outlines: { unnamed: string; joined: Plural };
  details: { head: { separator: string } };
  wizard: {
    back: string;
    boundary: {
      title: string;
      body: string;
      bodyShort: string;
      again: { title: string; body: string };
      total: Plural;
      compare: string;
      list: string;
      match: { same: string; changed: string; piece: string };
      manually: string;
      accept: { none: string } & Plural;
      keep: Plural;
      recheck: string;
      none: { title: string; body: string };
    };
  };
}

export interface JoinPointsWords {
  wizard: {
    back: string;
    choose: {
      points: {
        title: string;
        body: Plural;
        list: string;
        corner: string;
        other: string;
        action: Plural;
      };
    };
  };
}

export interface ObstacleListWords {
  details: { head: { separator: string } };
  shape: { type: Record<ObstacleType, string> };
  wizard: {
    back: string;
    obstacles: {
      keep: Plural;
      without: string;
      list: { label: string; more: string; rest: Plural };
      missing: { "no-type": string; "no-height": string };
    };
  };
}

export interface CheckWords {
  summary: { blocker: { noType: Plural; noHeight: Plural } };
  wizard: {
    back: string;
    check: {
      title: string;
      again: string;
      body: string;
      total: Plural;
      counts: { plots: Plural; obstacles: Plural; leftOut: Plural };
      changes: {
        added: string;
        corrected: string;
        removed: string;
        unchanged: string;
      };
      before: string;
      good: string;
      notice: Record<CheckNoticeKind, Plural>;
      repairs: { made: Plural; undo: string; see: string; hide: string };
      confirm: string;
    };
  };
}

/** What is good to know before confirming. */
export type CheckNoticeKind =
  "removed" | "split-plot" | "overlap" | "line-to-check" | "left-out";
