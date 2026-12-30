"use client";

import { type ReactNode, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Ellipsis,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  Button,
  cn,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Stepper,
  Tooltip,
  TooltipProvider,
} from "@rensaar/ui";
import { fill } from "../../lib/words";
import { afterTyping } from "../shape-details/use-as-typed";
import type { StepAction } from "./StepPanel";
import { useWizardSize } from "./wizard-size";
import type { WizardFrameWords, WizardStepId } from "./words";

export interface WizardStep {
  id: WizardStepId;
  /** It is finished, or everything before it is. A step that is not open is locked. */
  open: boolean;
  done: boolean;
}

export interface WizardBarProps {
  words: WizardFrameWords;
  project: string;
  /** The name of the file that the import is from. */
  file: string;
  steps: readonly WizardStep[];
  current: WizardStepId;
  /** Goes to an open step. It resets nothing. */
  onStep: (id: WizardStepId) => void;
  /** Leaves the import. The draft stays. */
  onLeave: () => void;
  leaveLabel: string;
  /** Undoes the last change. Absent when there is none. */
  onUndo?: () => void;
  onRedo?: () => void;
  onDiscard: () => void;
  /** Goes on, or saves. Absent on a screen that has its own button. */
  primary?: StepAction & { loading?: boolean };
  /** Why the main button is off. A phone has it in the panel, where there is room. */
  reason?: ReactNode;
}

/** The bar over the wizard: where it is, the steps, Undo, and the way on. */
export function WizardBar(props: WizardBarProps) {
  const {
    words,
    project,
    file,
    steps,
    current,
    onStep,
    onLeave,
    leaveLabel,
    onUndo,
    onRedo,
    onDiscard,
    primary,
    reason,
  } = props;
  const size = useWizardSize();
  const phone = size === "phone" || size === "side";
  const { review, wizard } = words;
  const stepper = <Steps {...props} />;

  return (
    <>
      <header className="flex h-topbar-height min-w-0 items-center gap-3 border-b border-default bg-surface px-3 font-sans">
        <TooltipProvider>
          <Tooltip content={leaveLabel}>
            <Button
              variant="soft"
              iconOnly
              aria-label={leaveLabel}
              onClick={onLeave}
              className="shrink-0"
            >
              <Icon icon={ArrowLeft} />
            </Button>
          </Tooltip>
        </TooltipProvider>
        <div className="min-w-0 flex-1">
          <h1
            className={cn(
              "truncate text-md font-semibold text-strong",
              phone && "sr-only",
            )}
          >
            {review.title}
          </h1>
          {phone ? (
            <StepsSheet
              words={words}
              steps={steps}
              current={current}
              onStep={onStep}
            />
          ) : (
            <p className="truncate text-xs text-muted">
              {fill(wizard.changes.from, { project, file })}
            </p>
          )}
        </div>
        {size === "desktop" ? (
          <div className="min-w-0 flex-2">{stepper}</div>
        ) : null}
        <div className="flex flex-1 shrink-0 items-center justify-end gap-1">
          {phone ? (
            <Button
              variant="ghost"
              iconOnly
              aria-label={wizard.undo}
              disabled={!onUndo}
              onClick={afterTyping(onUndo)}
            >
              <Icon icon={Undo2} />
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                disabled={!onUndo}
                onClick={afterTyping(onUndo)}
              >
                <Icon icon={Undo2} />
                {wizard.undo}
              </Button>
              <Button
                variant="ghost"
                disabled={!onRedo}
                onClick={afterTyping(onRedo)}
              >
                <Icon icon={Redo2} />
                {wizard.redo}
              </Button>
            </>
          )}
          {reason && !phone ? (
            <p role="status" className="px-2 text-sm text-muted">
              {reason}
            </p>
          ) : null}
          {primary ? (
            <Button
              variant="primary"
              loading={primary.loading ?? false}
              disabled={primary.disabled ?? false}
              onClick={afterTyping(primary.onClick)}
              className="shrink-0"
            >
              {primary.label}
            </Button>
          ) : null}
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" iconOnly aria-label={review.more}>
                <Icon icon={Ellipsis} />
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              {phone ? (
                <>
                  <MenuItem disabled={!onRedo} onSelect={afterTyping(onRedo)}>
                    <Icon icon={Redo2} />
                    {wizard.redo}
                  </MenuItem>
                  <MenuSeparator />
                </>
              ) : null}
              <MenuItem danger onSelect={onDiscard}>
                <Icon icon={Trash2} />
                {review.discardMenu}
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </header>
      {size === "tablet" ? (
        <div className="border-b border-default bg-surface px-5 py-3">
          {stepper}
        </div>
      ) : null}
    </>
  );
}

/** A finished step after one that is not is locked: it cannot be gone to yet. */
function stateOf({ id, open, done }: WizardStep, current: WizardStepId) {
  if (id === current) return "current";
  if (!open) return "locked";
  return done ? "done" : "open";
}

function Steps({ words, steps, current, onStep }: WizardBarProps) {
  const say = words.wizard.steps;
  return (
    <Stepper
      aria-label={say.label}
      steps={steps.map((step) => ({
        label: say[step.id],
        state: stateOf(step, current),
      }))}
      current={steps.findIndex(({ id }) => id === current)}
      doneLabel={say.done}
      openLabel={say.open}
      lockedLabel={say.locked}
      onStepSelect={(index) => {
        const step = steps[index];
        if (step) onStep(step.id);
      }}
    />
  );
}

/** On a phone the title says the step, and opens all of them. */
function StepsSheet({
  words,
  steps,
  current,
  onStep,
}: Pick<WizardBarProps, "words" | "steps" | "current" | "onStep">) {
  const [open, setOpen] = useState(false);
  const say = words.wizard.steps;
  const at = steps.findIndex(({ id }) => id === current);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
        className="flex min-h-touch cursor-pointer items-center gap-2 rounded-sm text-left"
      >
        <span>
          <span className="block text-md font-semibold text-strong">
            {say[current]}
          </span>{" "}
          <span className="block text-xs text-muted tabular-nums">
            {fill(say.at, {
              number: String(at + 1),
              count: String(steps.length),
            })}
          </span>
        </span>
        <Icon icon={ChevronDown} size="sm" />
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent
          side="left"
          className="h-auto pb-safe"
          aria-describedby={undefined}
        >
          <DrawerHeader closeLabel={say.close}>
            <DrawerTitle>{say.label}</DrawerTitle>
          </DrawerHeader>
          <ol>
            {steps.map((step, i) => {
              const { id } = step;
              const state = stateOf(step, current);
              const here = state === "current";
              const done = state === "done";
              return (
                <li key={id} aria-current={here ? "step" : undefined}>
                  <button
                    type="button"
                    disabled={here || state === "locked"}
                    onClick={() => {
                      setOpen(false);
                      onStep(id);
                    }}
                    className="flex min-h-touch w-full cursor-pointer items-center gap-3 px-5 text-left text-md text-default disabled:cursor-default"
                  >
                    <span
                      className={cn(
                        "flex size-step-size shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                        here
                          ? "bg-surface-raised text-brand-text shadow-step-current"
                          : done
                            ? "bg-brand text-on-brand"
                            : "bg-surface-raised text-muted shadow-button-secondary",
                      )}
                    >
                      {done ? <Icon icon={Check} size="sm" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "flex-1",
                        here && "font-semibold text-strong",
                      )}
                    >
                      {say[id]}
                    </span>
                    <span className="text-sm text-muted">
                      {state === "open" ? "" : say.state[state]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </DrawerContent>
      </Drawer>
    </>
  );
}
