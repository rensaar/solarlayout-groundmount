"use client";

import type { ReactNode } from "react";
import {
  Ban,
  CircleMinus,
  Layers,
  type LucideIcon,
  Split,
  TriangleAlert,
} from "lucide-react";
import { Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import { Line, type MadeRepair, Repairs } from "./GoodToKnow";
import { StepPanel } from "./StepPanel";
import { TotalArea } from "./TotalArea";
import type { CheckNoticeKind, CheckWords } from "./words";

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
  /** What stops the confirmation. Each opens what puts it right, from its line and from beside the button. */
  blockers?: readonly { kind: "no-type"; count: number }[];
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
  const reasons = blockers.map(({ count }) => ({
    label: plural(count, words.summary.blocker.noType),
    onClick: () => onBlocker?.(),
  }));
  return (
    <StepPanel
      title={changes ? check.again : check.title}
      body={fill(check.body, { revision: String(nextRevision) })}
      back={{ label: words.wizard.back, onClick: onBack }}
      primary={{
        label: check.confirm,
        onClick: onConfirm,
        disabled: reasons.length > 0,
      }}
      reasons={reasons}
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
        <dl className="grid gap-2">
          {(["added", "corrected", "removed", "unchanged"] as const).map(
            (kind) => (
              <div key={kind} className="flex justify-between gap-3">
                <dt>{check.changes[kind]}</dt>
                <dd className="font-semibold text-strong tabular-nums">
                  {formatCount(changes[kind])}
                </dd>
              </div>
            ),
          )}
        </dl>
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
      {reasons.length > 0 ? (
        <Lines title={check.before}>
          {reasons.map(({ label, onClick }) => (
            <Line
              key={label}
              icon={TriangleAlert}
              ink="text-warning"
              onClick={onClick}
            >
              {label}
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
      <h3 className="mb-1 text-sm font-semibold text-muted">{title}</h3>
      <ul>{children}</ul>
    </div>
  );
}
