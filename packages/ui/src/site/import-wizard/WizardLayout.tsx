"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { cn } from "@rensaar/ui";
import { useMergedRefs } from "../../lib/refs";
import { useReviewSize } from "../review-layout/use-review-size";
import { Grabber } from "../review-layout/Grabber";
import type { ReviewLayoutWords } from "../review-layout/words";
import { MapFoldContext } from "../site-map";
import { WizardSize } from "./wizard-size";

export interface WizardLayoutProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: { sheet: ReviewLayoutWords["sheet"]; wizard: { working: string } };
  /** A `WizardBar`, or a `ChangesBar`. */
  bar: ReactNode;
  /** Names the screen. When it changes, the focus goes to the new screen's title. */
  screen: string;
  /** The step's `StepPanel`. */
  children: ReactNode;
  /** A `SiteMap`. Give it the whole height: `className="h-full"`. */
  map: ReactNode;
  /** The map shows a problem up close: on a phone it gets more room. */
  closeUp?: boolean;
  /** The panel has a phone's whole screen, over the map. A handle on it takes it down and up. */
  covers?: boolean;
  /** The person moved the panel. Without it there is no handle. */
  onCoversChange?: (covers: boolean) => void;
  /** A change is on its way. */
  pending?: boolean;
}

/** The panel asks something, so on a phone on its side it stays beside the map. */
const BESIDE = { isOpen: true };

/** The panel's heights on a phone, where it can cover the map. */
const STOPS = ["half", "full"] as const;
const SHARE = { half: 0.67, full: 1 };

/**
 * An import as steps: a bar, then 1 question beside the map. On a phone the
 * map stays in view above the question. The page's own width sets the
 * arrangement. Give it a height, such as `h-dvh`.
 */
export function WizardLayout({
  words,
  bar,
  screen,
  children,
  map,
  closeUp = false,
  covers = false,
  onCoversChange,
  pending = false,
  className,
  ref,
  ...props
}: WizardLayoutProps) {
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const size = useReviewSize(root);
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const isCovered = covers && size === "phone";
  const was = useRef(screen);
  useLayoutEffect(() => {
    if (was.current === screen) return;
    was.current = screen;
    // The main button of the last screen is not the answer to this one.
    panel.current
      ?.querySelector<HTMLElement>("[data-part=step-title]")
      ?.focus();
  }, [screen]);

  return (
    <div
      ref={merged}
      aria-busy={pending}
      className={cn("@container/review h-full min-h-0 bg-default", className)}
      {...props}
    >
      <WizardSize value={size}>
        <div className="flex h-full min-h-0 flex-col">
          {bar}
          <p role="status" className="sr-only">
            {pending ? words.wizard.working : ""}
          </p>
          <div
            ref={body}
            className={cn(
              "relative grid min-h-0 flex-1 grid-cols-1 @tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1",
              closeUp ? "grid-rows-5" : "grid-rows-3",
            )}
          >
            <div
              ref={panel}
              key={screen}
              className={cn(
                isCovered
                  ? "absolute inset-0 z-sticky"
                  : closeUp
                    ? "row-span-3 row-start-3"
                    : "row-span-2 row-start-2",
                "flex min-h-0 min-w-0 flex-col border-t border-default @tablet/review:row-span-1 @tablet/review:row-start-1 @tablet/review:border-t-0 @tablet/review:border-r",
              )}
            >
              {onCoversChange ? (
                <div className="flex flex-col bg-surface @tablet/review:hidden">
                  <Grabber
                    stops={STOPS}
                    shares={SHARE}
                    stop={isCovered ? "full" : "half"}
                    onStop={(stop) => {
                      onCoversChange(stop === "full");
                    }}
                    body={body}
                    words={words.sheet}
                  />
                </div>
              ) : null}
              <div className="min-h-0 flex-1">{children}</div>
            </div>
            <div
              // What the panel covers cannot be reached.
              inert={isCovered}
              className={cn(
                "relative row-start-1 min-h-0 min-w-0 *:min-h-0 @tablet/review:col-start-2 @tablet/review:row-span-1",
                closeUp && "row-span-2",
              )}
            >
              <MapFoldContext value={size === "side" ? BESIDE : undefined}>
                {map}
              </MapFoldContext>
            </div>
          </div>
        </div>
      </WizardSize>
    </div>
  );
}
