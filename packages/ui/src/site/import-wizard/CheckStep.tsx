"use client";

import { type ReactNode, useState } from "react";
import {
  Ban,
  ChevronRight,
  CircleMinus,
  Layers,
  type LucideIcon,
  Split,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import {
  Button,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Icon,
  Tooltip,
  TooltipProvider,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural, type Plural } from "../../lib/words";
import { StepPanel } from "./StepPanel";
import { TotalArea } from "./TotalArea";
import type { CheckNoticeKind, CheckWords } from "./words";

/** A repair that the import made by itself. */
export interface MadeRepair {
  id: string;
  /** "A gap of 12 m in the boundary of Block A was closed." */
  text: string;
}

export interface CheckStepProps {
  words: CheckWords;
  /** The revision that confirming makes. */
  nextRevision: number;
  /** Written out. Absent while the API has none. */
  area?: string;
  areaNote?: string;
  /** The API's counts. */
  counts: { plots: number; obstacles: number; leftOut: number };
  /** For a site that exists: what confirming does to it, as the API counts it. */
  changes?: {
    added: number;
    corrected: number;
    removed: number;
    unchanged: number;
  };
  /** What stops the confirmation and is put right in step 2. */
  blockers?: readonly { kind: "no-type" | "no-height"; count: number }[];
  onBlocker?: () => void;
  notices?: readonly { kind: CheckNoticeKind; count: number }[];
  onNotice: (kind: CheckNoticeKind) => void;
  /** What the file holds that is not shown, in a sentence. */
  notShown?: string;
  repairs?: readonly MadeRepair[];
  onRepair: (id: string) => void;
  onUndoRepair: (id: string) => void;
  onBack: () => void;
  onConfirm: () => void;
  pending?: boolean;
}

const NOTICES: Record<CheckNoticeKind, { icon: LucideIcon; ink: string }> = {
  removed: { icon: CircleMinus, ink: "text-muted" },
  "split-plot": { icon: Split, ink: "text-warning" },
  overlap: { icon: Layers, ink: "text-muted" },
  "line-to-check": { icon: TriangleAlert, ink: "text-warning" },
  "left-out": { icon: Ban, ink: "text-muted" },
};

/** The last step: what confirming makes of the file, with nothing hidden. */
export function CheckStep({
  words,
  nextRevision,
  area,
  areaNote,
  counts,
  changes,
  blockers = [],
  onBlocker,
  notices = [],
  onNotice,
  notShown,
  repairs = [],
  onRepair,
  onUndoRepair,
  onBack,
  onConfirm,
  pending = false,
}: CheckStepProps) {
  const { check } = words.wizard;
  const stopped: Record<"no-type" | "no-height", Plural> = {
    "no-type": words.summary.blocker.noType,
    "no-height": words.summary.blocker.noHeight,
  };
  return (
    <StepPanel
      title={changes ? check.again : check.title}
      body={fill(check.body, { revision: String(nextRevision) })}
      back={{ label: words.wizard.back, onClick: onBack }}
      primary={{
        label: check.confirm,
        onClick: onConfirm,
        disabled: blockers.length > 0,
      }}
      pending={pending}
    >
      {area ? (
        <TotalArea
          label={plural(counts.plots, check.total)}
          area={area}
          note={areaNote}
        />
      ) : null}
      {changes ? (
        <DescriptionList>
          {(["added", "corrected", "removed", "unchanged"] as const).map(
            (kind) => (
              <DescriptionItem key={kind}>
                <DescriptionTerm>{check.changes[kind]}</DescriptionTerm>
                <DescriptionDetails numeric>
                  {formatCount(changes[kind])}
                </DescriptionDetails>
              </DescriptionItem>
            ),
          )}
        </DescriptionList>
      ) : (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-muted">
          {(["plots", "obstacles", "leftOut"] as const).map((kind) => (
            <li key={kind}>
              <b className="font-semibold text-strong tabular-nums">
                {formatCount(counts[kind])}
              </b>{" "}
              {plural(counts[kind], check.counts[kind])}
            </li>
          ))}
        </ul>
      )}
      {blockers.length > 0 ? (
        <Lines title={check.before}>
          {blockers.map(({ kind, count }) => (
            <Line
              key={kind}
              icon={TriangleAlert}
              ink="text-warning"
              onClick={onBlocker}
            >
              {plural(count, stopped[kind])}
            </Line>
          ))}
        </Lines>
      ) : null}
      {notices.length > 0 || repairs.length > 0 || notShown ? (
        <Lines title={check.good}>
          {notices.map(({ kind, count }) => (
            <Line
              key={kind}
              {...NOTICES[kind]}
              onClick={() => {
                onNotice(kind);
              }}
            >
              {plural(count, check.notice[kind])}
            </Line>
          ))}
          {notShown ? (
            <li className="flex min-h-touch items-center gap-2">
              <Icon icon={Ban} className="shrink-0 text-muted" />
              {notShown}
            </li>
          ) : null}
          {repairs.length > 0 ? (
            <Repairs
              words={check.repairs}
              repairs={repairs}
              onRepair={onRepair}
              onUndoRepair={onUndoRepair}
            />
          ) : null}
        </Lines>
      ) : null}
    </StepPanel>
  );
}

function Lines({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      <ul>{children}</ul>
    </div>
  );
}

/** A line that leads to the shapes it is about. */
function Line({
  icon,
  ink,
  onClick,
  children,
}: {
  icon: LucideIcon;
  ink: string;
  onClick?: () => void;
  children: string;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="-mx-2 flex min-h-touch w-full cursor-pointer items-center gap-2 rounded-sm px-2 text-left hover:bg-state-hover"
      >
        <Icon icon={icon} className={`shrink-0 ${ink}`} />
        <span className="min-w-0 flex-1">{children}</span>
        <Icon icon={ChevronRight} className="shrink-0 text-muted" />
      </button>
    </li>
  );
}

/** 1 repair has its Undo on the line. Several open as a list, each with its own. */
function Repairs({
  words,
  repairs,
  onRepair,
  onUndoRepair,
}: {
  words: CheckWords["wizard"]["check"]["repairs"];
  repairs: readonly MadeRepair[];
  onRepair: (id: string) => void;
  onUndoRepair: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [only, ...others] = repairs;
  if (!only) return null;
  const undo = ({ id, text }: MadeRepair) => (
    <Tooltip content={text}>
      <Button
        variant="link"
        className="shrink-0"
        onClick={() => {
          onUndoRepair(id);
        }}
      >
        {words.undo}
      </Button>
    </Tooltip>
  );
  const row = (repair: MadeRepair, text: string) => (
    <Tooltip content={repair.text}>
      <button
        type="button"
        onClick={() => {
          onRepair(repair.id);
        }}
        className="min-h-touch min-w-0 flex-1 cursor-pointer rounded-sm text-left hover:text-strong"
      >
        {text}
      </button>
    </Tooltip>
  );
  return (
    <TooltipProvider>
      <li className="flex items-center gap-2">
        <Icon icon={Wrench} className="shrink-0 text-muted" />
        {others.length === 0 ? (
          <>
            {row(only, plural(1, words.made))}
            {undo(only)}
          </>
        ) : (
          <>
            <span className="flex min-h-touch min-w-0 flex-1 items-center">
              {plural(repairs.length, words.made)}
            </span>
            <Button
              variant="link"
              aria-expanded={open}
              onClick={() => {
                setOpen(!open);
              }}
            >
              {open ? words.hide : words.see}
            </Button>
          </>
        )}
      </li>
      {open && others.length > 0
        ? repairs.map((repair) => (
            <li
              key={repair.id}
              className="flex items-center gap-2 pl-6 text-sm wrap-anywhere"
            >
              {row(repair, repair.text)}
              {undo(repair)}
            </li>
          ))
        : null}
    </TooltipProvider>
  );
}
