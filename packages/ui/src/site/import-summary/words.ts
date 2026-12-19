import type { Plural } from "../../lib/words";
import type { ShapeUse } from "../site-map";

/** What a file can hold that the map does not show. */
export type NotShownKind = "image-overlay" | "model" | "track" | "link";

/** The part of the app's catalog that the import summary shows. */
export interface ImportSummaryWords {
  summary: {
    label: string;
    count: Record<"shapes" | ShapeUse | "repairs", Plural>;
    head: { blockers: string; notices: string };
    blocker: {
      outOfDate: string;
      noPlot: string;
      openDefect: Plural;
      unansweredMatch: Plural;
      noType: Plural;
      noHeight: Plural;
    };
    blockers: { none: string };
    notice: {
      removed: Plural & { action: string };
      splitPlot: Plural;
      lineToCheck: Plural;
      joinedPlot: Plural;
      unmarked: Plural;
      /** In place of `unmarked`, once the shapes inside plots have their own lines. */
      unmarkedOutside: Plural;
      insidePlot: {
        text: string;
        areas: Plural;
        lines: Plural;
        points: Plural;
      };
    };
    hidden: Plural & {
      kind: Record<NotShownKind, Plural>;
      neverFollowed: string;
    };
  };
  confirm: {
    blocked: {
      title: Plural;
      body: { text: string; unmarked: Plural };
    };
    outOfDate: { title: string; body: string; action: string };
    removed: Plural;
  };
}

/** The part of the app's catalog that the confirm dialog shows. */
export interface ConfirmImportWords {
  confirm: { leftOut: Plural; removed: Plural };
  confirmImport: {
    title: string;
    body: string;
    /** For a draft of names and facts, which has no file. */
    bodyNoFile: string;
    revisionNote: string;
    cancel: string;
    confirm: string;
    close: string;
  };
}
