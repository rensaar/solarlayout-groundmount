import type { Plural } from "../../lib/words";
import type { SiteItemWords } from "../edit-site/SiteItems";
import type { SaveBarWords } from "../save-bar/SaveBar";
import type { ObstacleType } from "../site-map";
import type { RepairWords } from "./GoodToKnow";

export type WizardStepId = "boundary" | "obstacles" | "questions" | "check";

/** The parts of the app's catalog that the wizard's components show. */
export interface WizardFrameWords {
  review: { title: string; more: string; discardMenu: string };
  wizard: {
    steps: Record<WizardStepId, string> & {
      label: string;
      /** Read after a finished step's name. */
      done: string;
      /** Read after the name of a step that is open but not finished. */
      open: string;
      /** Read after a locked step's name: why it is locked. */
      locked: string;
      at: string;
      state: { done: string; current: string; locked: string };
      close: string;
    };
    undo: string;
    redo: string;
    working: string;
    changes: { from: string };
  };
}

export interface BoundaryWords {
  outlines: { unnamed: string };
  wizard: {
    boundary: {
      title: string;
      different: string;
      list: string;
      recheck: string;
    };
    changes: { more: { title: string; land: string } };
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

export interface ObstacleGroupsWords extends SiteItemWords {
  list: { expand: string; collapse: string };
  wizard: {
    back: string;
    obstacles: {
      keep: Plural;
      without: string;
      groups: { label: string; more: string; open: string; rest: Plural };
      /** The headings over what was added by hand and over what the file has. */
      byHand: { title: string; inFile: string };
    };
  };
}

export interface ChangesBarWords extends SaveBarWords {
  review: SaveBarWords["review"] & { back: string; discardMenu: string };
  wizard: SaveBarWords["wizard"] & { changes: { page: string; from: string } };
}

/** The groups of what an import changes, in their order. */
export type ChangeGroupId =
  "fix" | "corrected" | "added" | "removed" | "dropped" | "unchanged" | "good";

export interface ChangesWords {
  details: { chooseType: string };
  edit: { removeOne: string };
  shape: { type: Record<ObstacleType, string> };
  wizard: {
    check: { title: string; repairs: RepairWords };
    obstacles: { groups: { rest: Plural } };
    changes: {
      title: string;
      area: { only: string; now: string; before: string; notKnown: string };
      none: string;
      groups: Record<ChangeGroupId, string>;
      match: { label: string; none: string; nothing: string };
      type: { label: string; missing: string };
      more: { title: string; land: string; obstacles: string };
    };
  };
}
