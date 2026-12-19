import type { Plural } from "../lib/words.ts";

/** The part of the app's catalog that the import summary shows. */
export interface ImportSummaryWords {
  summary: {
    label: string;
    head: { blockers: string; notices: string; noticesFolded: string };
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
    };
    hidden: Plural;
    counts: Record<
      "shapes" | "plots" | "obstacles" | "unmarked" | "leftOut" | "repairs",
      Plural
    >;
    items: { overlay: Plural; model: Plural; link: Plural; links: string };
  };
  confirm: {
    blocked: { title: Plural; body: { text: string; unmarked: Plural } };
    outOfDate: { title: string; body: string; action: string };
    removed: Plural;
  };
}

/** The part of it that the confirm dialog shows. */
export interface ConfirmImportWords {
  confirm: { leftOut: Plural; removed: Plural };
  confirmImport: {
    title: string;
    body: string;
    revisionNote: string;
    cancel: string;
    confirm: string;
    close: string;
  };
}
