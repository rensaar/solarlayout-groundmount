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
import { WizardSize } from "./wizard-size";
import { WizardBar, type WizardBarProps } from "./WizardBar";

export interface WizardLayoutProps
  extends
    WizardBarProps,
    Omit<ComponentPropsWithRef<"div">, keyof WizardBarProps | "children"> {
  /** Names the screen. When it changes, the focus goes to the new screen's title. */
  screen: string;
  /** The step's `StepPanel`. */
  children: ReactNode;
  /** A `SiteMap`. Give it the whole height: `className="h-full"`. */
  map: ReactNode;
  /** The map shows a problem up close: on a phone it gets more room. */
  closeUp?: boolean;
  /** A change is on its way. */
  pending?: boolean;
}

/**
 * An import as steps: a bar, then 1 question beside the map. On a phone the
 * map stays in view above the question. The page's own width sets the
 * arrangement. Give it a height, such as `h-dvh`.
 */
export function WizardLayout({
  words,
  file,
  steps,
  current,
  onStep,
  onLeave,
  leaveLabel,
  onUndo,
  onRedo,
  onDiscard,
  screen,
  children,
  map,
  closeUp = false,
  pending = false,
  className,
  ref,
  ...props
}: WizardLayoutProps) {
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const size = useReviewSize(root);
  const panel = useRef<HTMLDivElement>(null);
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
          <WizardBar
            words={words}
            file={file}
            steps={steps}
            current={current}
            onStep={onStep}
            onLeave={onLeave}
            leaveLabel={leaveLabel}
            onUndo={onUndo}
            onRedo={onRedo}
            onDiscard={onDiscard}
          />
          <p role="status" className="sr-only">
            {pending ? words.wizard.working : ""}
          </p>
          <div
            className={cn(
              "grid min-h-0 flex-1 grid-cols-1 @tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1",
              closeUp ? "grid-rows-5" : "grid-rows-3",
            )}
          >
            <div
              ref={panel}
              key={screen}
              className={cn(
                closeUp ? "row-span-3 row-start-3" : "row-span-2 row-start-2",
                "min-h-0 min-w-0 border-t border-default @tablet/review:row-span-1 @tablet/review:row-start-1 @tablet/review:border-t-0 @tablet/review:border-r",
              )}
            >
              {children}
            </div>
            <div
              className={cn(
                "relative row-start-1 min-h-0 min-w-0 *:min-h-0 @tablet/review:col-start-2 @tablet/review:row-span-1",
                closeUp && "row-span-2",
              )}
            >
              {map}
            </div>
          </div>
        </div>
      </WizardSize>
    </div>
  );
}
