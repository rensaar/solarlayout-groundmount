"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { cn, Count, Tab, TabList, Tabs } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { Grabber } from "./Grabber";
import { MapFoldContext } from "../site-map";
import { useReviewSize } from "./use-review-size";
import { useSidePanel } from "./use-side-panel";
import type { ReviewLayoutWords } from "./words";

export interface ReviewPanel {
  id: string;
  /** Its tab: "Shapes", "Revisions". */
  label: string;
  /** A number beside the tab's name. */
  count?: number;
  /** Fills the panel and scrolls itself, or is scrolled by it. */
  content: ReactNode;
}

export interface ReviewLayoutProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: ReviewLayoutWords;
  /** A `ReviewBar`. */
  bar: ReactNode;
  /** A `SiteMap`. Give it the whole height: `className="h-full"`. */
  map: ReactNode;
  /** What stands beside the map, or under it on phones. More than one are tabs. */
  panels: readonly [ReviewPanel, ...ReviewPanel[]];
  /** The open tab's id. */
  panel?: string;
  onPanelChange?: (id: string) => void;
  /** What the open panel shows of what is on the map, by its id. A new one opens the panel of a phone on its side. */
  showing?: string;
}

/** The sheet's heights, lowest first. */
const STOPS = ["peek", "half", "full"] as const;
type Stop = (typeof STOPS)[number];

const ROWS: Record<Stop, string> = {
  peek: "grid-rows-sheet-peek",
  half: "grid-rows-sheet-half",
  full: "grid-rows-sheet-full",
};
/** How much of the page's height the sheet takes at each, to let go at the nearest. */
const SHARE: Record<Stop, number> = { peek: 0, half: 0.48, full: 0.75 };

/**
 * A map page: a bar, then the map with its panels. The page's own width sets
 * the arrangement, not the window's: two columns, or the map over a sheet. Give it a height, such as `h-dvh`.
 */
export function ReviewLayout({
  words,
  bar,
  map,
  panels,
  panel: panelProp,
  onPanelChange,
  showing,
  className,
  ref,
  ...props
}: ReviewLayoutProps) {
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const size = useReviewSize(root);
  const phone = size === "phone";
  const [first] = panels;
  const [own, setOwn] = useState(first.id);
  const asked = panelProp ?? own;
  const open = panels.some((p) => p.id === asked) ? asked : first.id;
  const [stop, setStop] = useState<Stop>("half");
  const body = useRef<HTMLDivElement>(null);
  const id = useId();

  const { isClosed, fold } = useSidePanel({
    size,
    label: first.label,
    showing,
  });

  const tabbed = phone || panels.length > 1;

  const choose = (next: string) => {
    if (panelProp === undefined) setOwn(next);
    onPanelChange?.(next);
    if (stop === "peek") setStop("half");
  };
  const step = (by: 1 | -1) => {
    const next = STOPS[STOPS.indexOf(stop) + by];
    if (next) setStop(next);
  };

  const panelProps = (panelId: string, shown: boolean) => ({
    id: `${id}-${panelId}`,
    ...(tabbed
      ? { role: "tabpanel", "aria-labelledby": `${id}-${panelId}-tab` }
      : {}),
    // Out of sight, not out of the page: a list keeps its place.
    className: cn(
      "absolute inset-0 flex flex-col overflow-y-auto",
      !shown && "invisible",
    ),
  });

  return (
    <div
      ref={merged}
      className={cn("@container/review h-full min-h-0 bg-default", className)}
      {...props}
    >
      <div className="flex h-full min-h-0 flex-col">
        {bar}
        <div
          ref={body}
          className={cn(
            "relative grid min-h-0 flex-1 grid-cols-1",
            isClosed
              ? "grid-rows-1"
              : [
                  "@tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1",
                  ROWS[stop],
                ],
          )}
        >
          <div
            className={cn(
              "row-start-2 flex min-h-0 min-w-0 flex-col border-t border-default bg-surface @tablet/review:row-start-1 @tablet/review:border-t-0 @tablet/review:border-r",
              isClosed && "hidden",
            )}
            onKeyDown={(event) => {
              if (
                !phone ||
                event.key !== "Escape" ||
                event.defaultPrevented ||
                stop === "peek" ||
                // A menu opened from the sheet is not in it.
                !event.currentTarget.contains(event.target as Node)
              )
                return;
              event.preventDefault();
              step(-1);
            }}
          >
            <Grabber
              stops={STOPS}
              shares={SHARE}
              stop={stop}
              onStop={setStop}
              body={body}
              words={words.sheet}
            />
            {tabbed ? (
              <Tabs value={open} onValueChange={choose}>
                <TabList
                  aria-label={words.review.panels}
                  className="px-3 @tablet/review:px-4"
                >
                  {panels.map((tab) => (
                    <Tab
                      key={tab.id}
                      value={tab.id}
                      id={`${id}-${tab.id}-tab`}
                      aria-controls={`${id}-${tab.id}`}
                    >
                      {tab.label}
                      {tab.count === undefined ? null : (
                        <Count>{formatCount(tab.count)}</Count>
                      )}
                    </Tab>
                  ))}
                </TabList>
              </Tabs>
            ) : null}
            <div
              className="relative min-h-0 flex-1"
              // What has the focus must not be under the fold.
              onFocus={() => {
                if (phone && stop === "peek") setStop("half");
              }}
            >
              {panels.map((item) => (
                <div key={item.id} {...panelProps(item.id, item.id === open)}>
                  {item.content}
                </div>
              ))}
            </div>
          </div>
          {/* The map gives up its own least height here, or it would run over the sheet. */}
          <div
            className={cn(
              "relative row-start-1 min-h-0 min-w-0 *:min-h-0",
              isClosed || "@tablet/review:col-start-2",
            )}
          >
            <MapFoldContext value={fold}>{map}</MapFoldContext>
          </div>
        </div>
      </div>
    </div>
  );
}
