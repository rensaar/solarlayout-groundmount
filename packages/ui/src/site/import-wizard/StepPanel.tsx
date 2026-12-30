"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button, cn, Icon } from "@rensaar/ui";
import { useWizardSize } from "./wizard-size";

export interface StepAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface StepPanelProps extends Omit<
  ComponentPropsWithRef<"section">,
  "children" | "title"
> {
  /** Above the title: "1 of 2". */
  kicker?: string;
  title: string;
  body?: string;
  children?: ReactNode;
  /** What the step ends with, above the buttons: the way to another screen of it. */
  link?: StepAction;
  /** Goes to the step or screen before this one. The first has none. */
  back?: StepAction;
  /** The step's 1 main button. It says what it does. Absent where the bar has it. */
  primary?: StepAction;
  /** Why the main button is off, beside it. Each leads to what puts it right. */
  reasons?: readonly StepAction[];
  /** A change is on its way. */
  pending?: boolean;
  /** The `ShapeCard` of what is looked at, above the buttons. What is over it gets shorter. */
  card?: ReactNode;
  /** What fills the panel and scrolls itself, such as a long list. It gets the heading, to scroll along. */
  fill?: (heading: ReactNode) => ReactNode;
}

/** A step's panel: what it asks and the answer. The main button is at the foot where it acts on what is chosen here, and in the bar where it goes on. */
export function StepPanel({
  kicker,
  title,
  body,
  children,
  link,
  back,
  primary,
  reasons = [],
  pending = false,
  card,
  fill,
  className,
  ...props
}: StepPanelProps) {
  const size = useWizardSize() === "desktop" ? "md" : "lg";
  const heading = (
    <div className="grid gap-2">
      {kicker ? (
        <p className="text-sm text-muted tabular-nums">{kicker}</p>
      ) : null}
      <h2
        tabIndex={-1}
        data-part="step-title"
        className="text-2xl font-semibold wrap-anywhere text-strong focus-visible:focus-inside"
      >
        {title}
      </h2>
      {body ? <p className="wrap-anywhere">{body}</p> : null}
    </div>
  );
  const way = link ? (
    <div>
      <Button
        variant="link"
        onClick={link.onClick}
        disabled={link.disabled ?? false}
      >
        {link.label}
      </Button>
    </div>
  ) : null;
  return (
    <section
      aria-label={title}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-surface font-sans text-md text-default",
        className,
      )}
      {...props}
    >
      {fill ? (
        <>
          <div className="flex min-h-0 flex-1 flex-col *:min-h-0 *:flex-1">
            {fill(
              <div className="grid gap-5 px-4 pt-4 pb-2 @tablet/review:px-5 @tablet/review:pt-5">
                {heading}
                {children}
              </div>,
            )}
          </div>
          {way ? (
            <div className="shrink-0 border-t border-default px-4 py-2 @tablet/review:px-5">
              {way}
            </div>
          ) : null}
        </>
      ) : (
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4 @tablet/review:gap-5 @tablet/review:p-5">
          {heading}
          {children}
          {way}
        </div>
      )}
      {card ? (
        <div className="max-h-1/2 shrink-0 overflow-y-auto">{card}</div>
      ) : null}
      {primary || back ? (
        <div className="grid shrink-0 gap-2 border-t border-default p-3">
          {reasons.map((reason) => (
            <div key={reason.label} className="flex items-center gap-2">
              <Icon icon={TriangleAlert} className="shrink-0 text-warning" />
              <Button variant="link" onClick={reason.onClick}>
                {reason.label}
              </Button>
            </div>
          ))}
          <div className="flex gap-1">
            {back ? (
              <Button
                variant="ghost"
                size={size}
                onClick={back.onClick}
                disabled={back.disabled ?? false}
              >
                {back.label}
              </Button>
            ) : null}
            {primary ? (
              <Button
                variant="primary"
                size={size}
                loading={pending}
                disabled={primary.disabled ?? false}
                onClick={primary.onClick}
                // A long answer takes 2 lines beside Back.
                className={cn(
                  "h-auto min-w-0 flex-1 py-1 whitespace-normal pointer-coarse:h-auto pointer-coarse:min-h-control-lg",
                  size === "lg" ? "min-h-control-lg" : "min-h-control-md",
                )}
              >
                <span className="min-w-0 wrap-anywhere">{primary.label}</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
