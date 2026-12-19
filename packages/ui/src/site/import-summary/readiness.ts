/** What stops a draft from being confirmed. */
export type BlockerKind =
  | "out-of-date"
  | "no-plot"
  | "open-defect"
  | "unanswered-match"
  | "no-type"
  | "no-height";

/** What is good to know before confirming, and never stops it. */
export type NoticeKind =
  | "removed"
  | "split-plot"
  | "line-to-check"
  | "joined-plot"
  | "inside-plot"
  | "unmarked";

/**
 * Whether a draft can be confirmed, as the API says: each kind of blocker and
 * of notice there is, with its count. It is shown here, never worked out.
 */
export interface Readiness {
  blockers: readonly { kind: BlockerKind; count: number }[];
  notices: readonly { kind: NoticeKind; count: number }[];
}

/** The kinds that have shapes in the draft, which the list can show. */
export type ListedKind = Exclude<
  BlockerKind | NoticeKind,
  "out-of-date" | "no-plot" | "removed" | "inside-plot"
>;

/** What 1 plot holds that nobody has marked, as the API counts it. */
export interface InsidePlot {
  /** The plot's id. */
  id: string;
  name: string;
  areas: number;
  lines: number;
  points: number;
}

/** How many the API found of a notice: 0 when it names none. */
export const noticeCount = (readiness: Readiness, of: NoticeKind): number =>
  readiness.notices.find(({ kind }) => kind === of)?.count ?? 0;

/** Everything that nobody has marked, inside a plot or outside: confirming leaves it out. */
export const leftOutCount = (readiness: Readiness): number =>
  noticeCount(readiness, "unmarked") + noticeCount(readiness, "inside-plot");
