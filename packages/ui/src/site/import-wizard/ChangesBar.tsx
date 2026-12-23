"use client";

import { fill } from "../../lib/words";
import { SaveBar, type SaveBarProps } from "../save-bar/SaveBar";
import { useWizardSize } from "./wizard-size";
import type { ChangesBarWords } from "./words";

export interface ChangesBarProps extends Pick<
  SaveBarProps,
  | "onLeave"
  | "onUndo"
  | "onRedo"
  | "onDiscard"
  | "onSave"
  | "canSave"
  | "reason"
  | "saving"
> {
  words: ChangesBarWords;
  project: string;
  /** The file's name. */
  file: string;
}

/** The bar over a corrected file. A phone has the reason in the panel, where there is room. */
export function ChangesBar({
  project,
  file,
  reason,
  ...props
}: ChangesBarProps) {
  const size = useWizardSize();
  const phone = size === "phone" || size === "side";
  const { review, wizard } = props.words;
  return (
    <SaveBar
      {...props}
      title={wizard.changes.page}
      detail={fill(wizard.changes.from, { project, file })}
      leaveLabel={review.back}
      discardLabel={review.discardMenu}
      reason={phone ? undefined : reason}
      phone={phone}
    />
  );
}
