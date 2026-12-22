"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { ImageOff, type LucideIcon, OctagonAlert, X } from "lucide-react";
import { Button, cn, Icon, Spinner } from "@rensaar/ui";
import type { ImageryState } from "./use-imagery";
import type { MapBaseWords } from "./words";

/** The imagery's credit, word for word as its supplier asks. */
export function MapAttribution({ children }: { children: string }) {
  return (
    <p
      data-chrome="attribution"
      className="absolute right-0 bottom-0 z-sticky m-0 max-w-full rounded-tl-sm bg-surface-overlay px-2 py-0.5 font-sans text-2xs text-default @max-tablet/map:left-0 @max-tablet/map:rounded-none @max-tablet/map:text-center"
    >
      {children}
    </p>
  );
}

/** Under the map's top row, whose buttons are larger on touch. */
const UNDER_TOOLS =
  "pointer-events-none absolute inset-x-3 top-canvas-beside-tools z-sticky mt-2 flex justify-center pointer-coarse:mt-4";

/** One line over the map: what is loading, or what to do. */
export function MapStatus({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    // Always there, so a screen reader hears what appears in it.
    <div role="status" className={cn(UNDER_TOOLS, className)}>
      {children ? (
        <div
          // The next fit goes under it. The map never moves because it came.
          data-chrome="top"
          className="pointer-events-auto flex items-center gap-2 rounded-md py-1.5 pr-3 pl-3 font-sans text-sm text-strong glass-chrome has-[button]:pr-1.5"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export interface MapMessageProps {
  /** Without it nothing shows, and the next one is read out as it comes. */
  text?: string;
  icon: LucideIcon;
  onClose: () => void;
  /** "Hide this message". */
  closeLabel: string;
  /**
   * The person closed the messages, for the next ones too. Each is still read
   * out, and a small button brings them back. Leave it out for a message that
   * is gone once it is closed.
   */
  closed?: { showLabel: string; onShow: () => void };
  /**
   * The text says what is wrong and must be put right first. It shows also
   * when the messages are closed, and cannot be closed.
   */
  problem?: boolean;
  /** The map is too short for the message above the zoom: it goes beside it. */
  aside?: boolean;
}

/** Whether a message is over the map now, and not only the button for it. */
export const messageShows = (
  message: Pick<MapMessageProps, "text" | "problem" | "closed"> | undefined,
): boolean =>
  message?.text !== undefined &&
  (message.problem === true || message.closed === undefined);

/**
 * What a person can do next, over the map (the design system's MapGuide card).
 * It is opaque, so that it reads on pale soil as on trees. It rises as it
 * comes; when its text changes, a ring says so.
 */
export function MapMessage({
  text,
  icon,
  onClose,
  closeLabel,
  closed,
  problem = false,
  aside = false,
}: MapMessageProps) {
  const shown = messageShows({ text, problem, closed });
  const [step, setStep] = useState({ text, shown, turn: 0 });
  if (step.text !== text || step.shown !== shown)
    setStep({ text, shown, turn: shown && step.shown ? step.turn + 1 : 0 });

  // Closing takes the button that was pressed away, and so does showing.
  const pressed = useRef(false);
  const other = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pressed.current) other.current?.focus({ preventScroll: true });
    pressed.current = false;
  }, [shown]);

  return (
    <div
      className={
        aside
          ? "pointer-events-none absolute top-3 right-16 left-3 z-sticky flex justify-center"
          : UNDER_TOOLS
      }
    >
      <div
        data-chrome={shown ? "top" : undefined}
        className={cn(
          shown &&
            "pointer-events-auto relative flex min-h-touch max-w-prose animate-dialog items-start gap-2 rounded-md bg-surface py-2 pr-2 pl-3 font-sans text-md font-medium text-strong @max-tablet/map:w-full @max-tablet/map:max-w-none",
          shown && (problem ? "danger-ring" : "casing-edge"),
        )}
      >
        {shown ? (
          <Icon
            icon={problem ? OctagonAlert : icon}
            size="lg"
            className={cn(
              "mt-1 shrink-0 pointer-coarse:mt-2",
              problem ? "text-danger" : "text-brand-text",
            )}
          />
        ) : null}
        {/* Always there, so a screen reader hears what appears in them. */}
        <span
          className={
            shown
              ? "min-w-0 flex-1 py-1 pr-2 wrap-anywhere pointer-coarse:py-2"
              : "sr-only"
          }
        >
          <span role="status">{problem ? null : text}</span>
          <span role="alert">{problem ? text : null}</span>
        </span>
        {shown && !problem ? (
          <Button
            ref={other}
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={closeLabel}
            onClick={() => {
              pressed.current = true;
              onClose();
            }}
          >
            <Icon icon={X} />
          </Button>
        ) : null}
        {shown && !problem ? (
          <AttentionRing key={step.turn} first={step.turn === 0} />
        ) : null}
      </div>
      {closed && !shown && text !== undefined ? (
        <div
          data-chrome="top"
          className="pointer-events-auto rounded-sm glass-chrome"
        >
          <Button
            ref={other}
            variant="ghost"
            size="sm"
            aria-expanded={false}
            onClick={() => {
              pressed.current = true;
              closed.onShow();
            }}
          >
            <Icon icon={icon} />
            {closed.showLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** How long the ring stands where it does not pulse, in milliseconds. */
const STILL = 2_000;

/**
 * The ring around a message that is new. It lies over the message, so that it
 * starts again with each text and the message itself stays as it is. The
 * first message rises, and has the ring only where nothing may move.
 */
function AttentionRing({ first }: { first: boolean }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), STILL);
    return () => clearTimeout(timer);
  }, []);
  if (over) return null;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-md",
        first && "hidden motion-reduce:block",
      )}
    >
      <div
        className="size-full rounded-md attention-ring"
        onAnimationEnd={(event) => {
          if (event.animationName === "rw-pulse") setOver(true);
        }}
      />
    </div>
  );
}

/** Says that the imagery is slow, or that it did not come. */
export function ImageryStatus({
  state,
  onRetry,
  onDismiss,
  words,
}: {
  state: ImageryState;
  onRetry: () => void;
  onDismiss: () => void;
  words: MapBaseWords["imagery"];
}) {
  return (
    <MapStatus>
      {state === "loading" ? (
        <>
          <Spinner size="sm" role="presentation" aria-hidden="true" />
          {words.loading}
        </>
      ) : state === "failed" ? (
        <>
          <Icon icon={ImageOff} className="text-warning" />
          {words.failed}
          <Button variant="ghost" size="sm" onClick={onRetry}>
            {words.retry}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={words.dismiss}
            onClick={onDismiss}
          >
            <Icon icon={X} />
          </Button>
        </>
      ) : null}
    </MapStatus>
  );
}
