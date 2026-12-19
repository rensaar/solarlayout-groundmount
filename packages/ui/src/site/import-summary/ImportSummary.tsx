"use client";

import { type ComponentPropsWithRef, type ReactNode, useId } from "react";
import {
  CircleCheck,
  CircleDashed,
  CircleMinus,
  EyeOff,
  History,
  Info,
  Link2,
  type LucideIcon,
  OctagonAlert,
  Ruler,
  Shapes,
  SquareDashed,
  Split,
  Tag,
  TriangleAlert,
  UtilityPole,
} from "lucide-react";
import { Alert, Button, cn, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, listed, type Plural, plural } from "../../lib/words";
import type { ShapeUse, SiteShape } from "../site-map";
import {
  type BlockerKind,
  type InsidePlot,
  leftOutCount,
  type ListedKind,
  noticeCount,
  type NoticeKind,
  type Readiness,
} from "./readiness";
import type { ImportSummaryWords, NotShownKind } from "./words";

/** 1 thing in the file that the map does not show. */
export interface NotShown {
  kind: NotShownKind;
  /** Its name in the file, or a link's address. */
  name?: string;
}

export interface ImportSummaryProps extends Omit<
  ComponentPropsWithRef<"section">,
  "children"
> {
  words: ImportSummaryWords;
  /** The draft's shapes, for the counts. */
  shapes: readonly SiteShape[];
  /** What stops the confirmation and what is good to know, from the API. */
  readiness: Readiness;
  /** Show the shapes a line is about in the list. */
  onFilter: (kind: ListedKind | "unmarked-outside") => void;
  /** Each plot that holds shapes nobody has marked, from the API. Each has a line of its own. */
  insidePlots?: readonly InsidePlot[];
  /** Show the shapes that 1 plot holds, by the plot's id. */
  onShowInside?: (plotId: string) => void;
  /** What the file holds that the map does not show. */
  notShown?: readonly NotShown[];
  /**
   * In the shapes panel: Good to know and what is not shown fold into 1 closed
   * line each, so the list keeps its room. Default false, all open.
   */
  compact?: boolean;
  /**
   * Confirm was pressed with something left: says what. Move the focus here
   * too, with the `ref`.
   */
  blocked?: boolean;
  /**
   * Show on the map, for the plots and obstacles that confirming removes.
   * Without it, the notice has no link.
   */
  onShowRemoved?: () => void;
  /** Discard the import, the only way on when the site changed after it began. */
  onDiscard: () => void;
}

type Words = ImportSummaryWords["summary"];

interface Line<K> {
  kind: K;
  icon: LucideIcon;
  ink: string;
  text: (words: Words, n: number) => string;
}

/** In the order they are listed. */
const BLOCKERS: readonly Line<BlockerKind>[] = [
  {
    kind: "out-of-date",
    icon: History,
    ink: "text-danger",
    text: ({ blocker }) => blocker.outOfDate,
  },
  {
    kind: "no-plot",
    icon: Shapes,
    ink: "text-danger",
    text: ({ blocker }) => blocker.noPlot,
  },
  {
    kind: "open-defect",
    icon: OctagonAlert,
    ink: "text-danger",
    text: ({ blocker }, n) => plural(n, blocker.openDefect),
  },
  {
    kind: "unanswered-match",
    icon: Link2,
    ink: "text-warning",
    text: ({ blocker }, n) => plural(n, blocker.unansweredMatch),
  },
  {
    kind: "no-type",
    icon: Tag,
    ink: "text-warning",
    text: ({ blocker }, n) => plural(n, blocker.noType),
  },
  {
    kind: "no-height",
    icon: Ruler,
    ink: "text-warning",
    text: ({ blocker }, n) => plural(n, blocker.noHeight),
  },
];

const NOTICES: readonly Line<Exclude<NoticeKind, "inside-plot">>[] = [
  {
    kind: "removed",
    icon: CircleMinus,
    ink: "text-muted",
    text: ({ notice }, n) => plural(n, notice.removed),
  },
  {
    kind: "split-plot",
    icon: Split,
    ink: "text-muted",
    text: ({ notice }, n) => plural(n, notice.splitPlot),
  },
  {
    kind: "line-to-check",
    icon: UtilityPole,
    ink: "text-muted",
    text: ({ notice }, n) => plural(n, notice.lineToCheck),
  },
  {
    kind: "joined-plot",
    icon: TriangleAlert,
    ink: "text-muted",
    text: ({ notice }, n) => plural(n, notice.joinedPlot),
  },
  {
    kind: "unmarked",
    icon: CircleDashed,
    ink: "text-muted",
    text: ({ notice }, n) => plural(n, notice.unmarked),
  },
];

const USES: readonly ShapeUse[] = ["plot", "obstacle", "unmarked", "left-out"];
const NOT_SHOWN: readonly NotShownKind[] = [
  "image-overlay",
  "model",
  "track",
  "link",
];

/** The lines that the API has a count for, in the design's order. */
function linesOf<K extends string>(
  lines: readonly Line<K>[],
  given: readonly { kind: string; count: number }[],
) {
  return lines.flatMap((line) => {
    const count = given.find(({ kind }) => kind === line.kind)?.count ?? 0;
    return count > 0 ? [{ ...line, count }] : [];
  });
}

/**
 * The top of the shapes panel: what the draft holds, what stops the
 * confirmation and what is good to know, each line a way to the shapes it is
 * about. The API decides what is in it; the summary works none of it out.
 */
export function ImportSummary({
  words,
  shapes,
  readiness,
  onFilter,
  insidePlots = [],
  onShowInside,
  notShown = [],
  compact = false,
  blocked = false,
  onShowRemoved,
  onDiscard,
  className,
  ...props
}: ImportSummaryProps) {
  const { summary, confirm } = words;
  const all = linesOf(BLOCKERS, readiness.blockers);
  const outOfDate = all.find(({ kind }) => kind === "out-of-date");
  // Nothing else can be fixed in a draft that can only be discarded.
  const blockers = outOfDate ? [outOfDate] : all;
  const notices = linesOf(NOTICES, readiness.notices);
  const removed = noticeCount(readiness, "removed");
  const noticesLine = `${summary.head.notices} · ${formatCount(notices.length + insidePlots.length)}`;

  const noticeList = (
    <ul className="grid gap-1">
      {insidePlots.map((plot) => (
        <Item
          key={plot.id}
          icon={SquareDashed}
          ink="text-muted"
          strong={false}
          onClick={() => {
            onShowInside?.(plot.id);
          }}
        >
          {insideText(summary, plot)}
        </Item>
      ))}
      {notices.map(({ kind, count, icon, ink, text }) =>
        kind === "removed" ? (
          // A removed one has no shape in the draft to list: the map shows it.
          <li key={kind} className="flex flex-col items-start">
            <span className="flex min-h-target-compact items-center gap-2">
              <Icon icon={icon} className={cn("shrink-0", ink)} />
              {text(summary, count)}
            </span>
            {onShowRemoved ? (
              <button
                type="button"
                className="ml-6 inline-flex min-h-target-compact cursor-pointer items-center rounded-xs text-brand-text hover:underline pointer-coarse:min-h-touch"
                onClick={onShowRemoved}
              >
                {summary.notice.removed.action}
              </button>
            ) : null}
          </li>
        ) : (
          <Item
            key={kind}
            icon={icon}
            ink={ink}
            strong={false}
            onClick={() => {
              onFilter(
                kind === "unmarked" && insidePlots.length > 0
                  ? "unmarked-outside"
                  : kind,
              );
            }}
          >
            {kind === "unmarked" && insidePlots.length > 0
              ? plural(count, summary.notice.unmarkedOutside)
              : text(summary, count)}
          </Item>
        ),
      )}
    </ul>
  );

  return (
    <section
      aria-label={summary.label}
      tabIndex={-1}
      className={cn(
        "grid gap-2 border-b border-default px-4 py-3 font-sans text-sm text-default focus-visible:focus-inside",
        className,
      )}
      {...props}
    >
      {blocked && outOfDate ? (
        <Alert
          tone="danger"
          role="alert"
          title={confirm.outOfDate.title}
          actions={
            <Button variant="secondary" size="sm" onClick={onDiscard}>
              {confirm.outOfDate.action}
            </Button>
          }
        >
          {confirm.outOfDate.body}
        </Alert>
      ) : blocked && blockers.length > 0 ? (
        <Alert
          tone="warning"
          role="alert"
          title={plural(
            blockers.reduce((sum, { count }) => sum + count, 0),
            confirm.blocked.title,
          )}
        >
          {[
            fill(confirm.blocked.body.text, {
              list: listed(
                blockers.map(({ count, text }) => text(summary, count)),
              ),
              unmarked: plural(
                leftOutCount(readiness),
                confirm.blocked.body.unmarked,
              ),
            }),
            ...(removed > 0 ? [plural(removed, confirm.removed)] : []),
          ].join(" ")}
        </Alert>
      ) : null}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-muted">
        <li>
          <Counted n={shapes.length} words={summary.count.shapes} />
        </li>
        {USES.map((use) => (
          <li key={use}>
            <Counted
              n={shapes.filter((shape) => shape.use === use).length}
              words={summary.count[use]}
            />
          </li>
        ))}
        <li>
          <Counted
            n={shapes.filter((s) => s.statuses?.includes("repair")).length}
            words={summary.count.repairs}
          />
        </li>
      </ul>
      <Group title={summary.head.blockers}>
        <ul className="grid gap-1">
          {blockers.length === 0 ? (
            <li className="flex min-h-target-compact items-center gap-2 text-strong">
              <Icon icon={CircleCheck} className="text-success" />
              {summary.blockers.none}
            </li>
          ) : (
            blockers.map(({ kind, count, icon, ink, text }) =>
              kind === "out-of-date" || kind === "no-plot" ? (
                // These have no shapes to show.
                <li
                  key={kind}
                  className="flex min-h-target-compact items-center gap-2 text-strong"
                >
                  <Icon icon={icon} className={cn("shrink-0", ink)} />
                  {text(summary, count)}
                </li>
              ) : (
                <Item
                  key={kind}
                  icon={icon}
                  ink={ink}
                  onClick={() => {
                    onFilter(kind);
                  }}
                >
                  {text(summary, count)}
                </Item>
              ),
            )
          )}
        </ul>
      </Group>
      {notices.length + insidePlots.length === 0 ? null : compact ? (
        <details className="border-t border-default pt-2">
          <Summary icon={Info}>{noticesLine}</Summary>
          <div className="mt-1">{noticeList}</div>
        </details>
      ) : (
        <Group title={summary.head.notices}>{noticeList}</Group>
      )}
      {notShown.length > 0 ? (
        <details open={!compact} className="border-t border-default pt-2">
          <Summary icon={EyeOff}>
            {plural(notShown.length, summary.hidden)}
          </Summary>
          <ul className="mt-1 grid gap-1 pl-6">
            {NOT_SHOWN.map((kind) => {
              const those = notShown.filter((it) => it.kind === kind);
              if (those.length === 0) return null;
              const names = those.flatMap(({ name }) => name ?? []).join(", ");
              const note = [
                names,
                kind === "link" ? summary.hidden.neverFollowed : "",
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={kind}>
                  <Counted n={those.length} words={summary.hidden.kind[kind]} />
                  {note === "" ? null : (
                    <span className="block text-xs wrap-anywhere text-muted">
                      {note}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** "Inside Boundary 1: 375 areas and 465 points not marked, so left out". */
const insideText = (
  { notice: { insidePlot } }: Words,
  { name, areas, lines, points }: InsidePlot,
): string =>
  fill(insidePlot.text, {
    plot: name,
    shapes: listed(
      (
        [
          [areas, insidePlot.areas],
          [lines, insidePlot.lines],
          [points, insidePlot.points],
        ] as const
      ).flatMap(([n, words]) => (n > 0 ? plural(n, words) : [])),
    ),
  });

/** A count in words, "1,284 shapes", with the number set apart. */
function Counted({ n, words }: { n: number; words: Plural }) {
  const [before, after] = (n === 1 ? words.one : words.many).split("#");
  return (
    <>
      {before}
      <b className="font-semibold text-strong tabular-nums">{formatCount(n)}</b>
      {after}
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1">
      <h3 id={id} className="text-xs font-semibold text-muted">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Summary({
  icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <summary className="flex min-h-target-compact cursor-pointer list-none items-center gap-2 rounded-xs text-strong pointer-coarse:min-h-touch [&::-webkit-details-marker]:hidden">
      <Icon icon={icon} className="text-muted" />
      {children}
    </summary>
  );
}

function Item({
  icon,
  ink,
  strong = true,
  children,
  ...props
}: ComponentPropsWithRef<"button"> & {
  icon: LucideIcon;
  ink: string;
  strong?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        className={cn(
          "flex min-h-target-compact w-full cursor-pointer items-center gap-2 rounded-xs text-left hover:underline pointer-coarse:min-h-touch",
          strong ? "text-strong" : "text-default",
        )}
        {...props}
      >
        <Icon icon={icon} className={cn("shrink-0", ink)} />
        {children}
      </button>
    </li>
  );
}
