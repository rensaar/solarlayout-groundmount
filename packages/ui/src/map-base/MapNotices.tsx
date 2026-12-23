"use client";

import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { ImageOff, type LucideIcon, OctagonAlert, X } from "lucide-react";
import type { Map as MapLibre } from "maplibre-gl";
import { Button, cn, Icon, Spinner } from "@rensaar/ui";
import type { MapPosition } from "./types";
import { useClearPlace } from "./use-clear-place";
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

/** A button of a message, for the step that its text is about. */
export interface MapMessageAction {
  label: string;
  onClick: (event: MouseEvent) => void;
  /** The step's main one, of which there is 1. */
  primary?: boolean;
  disabled?: boolean;
}

export interface MapMessageProps {
  /** Without it nothing shows, and the next one is read out as it comes. */
  text?: string;
  icon: LucideIcon;
  /** What it says takes a moment: a spinner turns in place of the icon. */
  busy?: boolean;
  /** What the person can do now, the main one first and the way out last. */
  actions?: readonly MapMessageAction[];
  /**
   * The first of `actions` is pressed again and again, such as Place corner.
   * It then keeps its place, at the right end, while others come and go.
   */
  repeats?: boolean;
  /** Leave it out for a message with the buttons of a step in progress. */
  close?: { label: string; onClose: () => void };
  /** The text says what is wrong and must be put right first. It cannot be closed. */
  problem?: boolean;
  /** At the foot of a narrow map, where thumbs are. */
  docked?: boolean;
  /** At the very top, beside the buttons in the corner: a map with little height, whose centre stays clear. */
  beside?: boolean;
  /** The map, and what a message may not cover on it. */
  map?: MapLibre | null;
  clearOf?: readonly MapPosition[];
}

/**
 * What a person can do now, over the map, with the buttons for it (the design
 * system's MapGuide card). It is opaque, so that it reads on pale soil as on
 * trees. It rises as it comes; when its text changes, a ring says so. It is
 * at the top, and goes to the foot when it would cover what is drawn there.
 */
export function MapMessage({
  text,
  icon,
  busy = false,
  actions = NO_ACTIONS,
  repeats = false,
  close,
  problem = false,
  docked = false,
  beside = false,
  map = null,
  clearOf = NOWHERE,
}: MapMessageProps) {
  const shown = text !== undefined;
  const [step, setStep] = useState({ text, turn: 0 });
  if (step.text !== text)
    setStep({
      text,
      turn: shown && step.text !== undefined ? step.turn + 1 : 0,
    });
  const room = useRef<HTMLDivElement>(null);
  const low = useClearPlace(map, room, clearOf) || docked;
  const closes = shown && !problem ? close : undefined;

  return (
    <div
      ref={room}
      className={cn(
        "pointer-events-none absolute z-sticky flex flex-col items-center",
        beside
          ? "top-3 right-24 bottom-map-foot-narrow left-3 mb-12"
          : // From under the top row to above the tools at the foot.
            "inset-x-3 top-canvas-beside-tools bottom-map-foot mt-2 mb-24 @max-tablet/map:bottom-map-foot-narrow pointer-coarse:mt-4",
        !beside && (docked ? "@max-tablet/map:mb-0" : "@max-tablet/map:mb-12"),
        low && "justify-end",
      )}
    >
      <div
        data-chrome={shown ? (low ? "bottom" : "top") : undefined}
        className={cn(
          shown &&
            "pointer-events-auto relative flex min-h-touch max-w-app animate-dialog flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-surface py-1.5 pr-1.5 pl-3 font-sans text-md font-medium text-strong @max-tablet/map:w-full",
          shown && repeats && "w-full max-w-prose",
          shown && (problem ? "danger-ring" : "casing-edge"),
        )}
      >
        <div className="flex min-w-0 flex-1 basis-auto items-center gap-2">
          {shown && busy ? (
            <Spinner size="sm" className="shrink-0" />
          ) : shown ? (
            <Icon
              icon={problem ? OctagonAlert : icon}
              size="lg"
              className={cn(
                "shrink-0",
                problem ? "text-danger" : "text-brand-text",
              )}
            />
          ) : null}
          {/* Always there, so a screen reader hears what appears in them. */}
          <span
            className={
              shown ? "min-w-0 flex-1 py-0.5 wrap-anywhere" : "sr-only"
            }
          >
            <span role="status">{problem ? null : text}</span>
            <span role="alert">{problem ? text : null}</span>
          </span>
        </div>
        {shown && actions.length > 0 ? (
          <div
            className={cn(
              "ml-auto flex flex-wrap justify-end gap-2 @max-tablet/map:order-last @max-tablet/map:basis-full",
              repeats && "basis-full",
            )}
          >
            {(repeats ? actions.toReversed() : actions).map(
              ({ label, onClick, primary, disabled }) => (
                <Button
                  key={label}
                  variant={primary ? "primary" : "secondary"}
                  size="sm"
                  className={cn(
                    "pointer-coarse:min-h-touch",
                    primary && repeats && "@max-tablet/map:min-w-1/2",
                  )}
                  disabled={disabled}
                  onClick={onClick}
                >
                  {label}
                </Button>
              ),
            )}
          </div>
        ) : null}
        {closes ? (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={closes.label}
            onClick={closes.onClose}
          >
            <Icon icon={X} />
          </Button>
        ) : null}
        {shown && !problem ? (
          <AttentionRing key={step.turn} first={step.turn === 0} />
        ) : null}
      </div>
    </div>
  );
}

const NO_ACTIONS: readonly MapMessageAction[] = [];
const NOWHERE: readonly MapPosition[] = [];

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
