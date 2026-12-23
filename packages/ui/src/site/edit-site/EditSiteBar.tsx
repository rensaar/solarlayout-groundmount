"use client";

import { fill } from "../../lib/words";
import { SaveBar } from "../save-bar/SaveBar";
import type { EditSiteWords } from "./words";

export interface EditSiteBarProps {
  words: EditSiteWords;
  /** The project's name. */
  project: string;
  /** The revision that the change started from. */
  revision: number;
  /** Leaves the page. The draft stays. */
  onLeave: () => void;
  /** Undoes the last change. Absent when there is none. */
  onUndo?: () => void;
  onRedo?: () => void;
  onDiscard: () => void;
  onSave: () => void;
  /** Something changed, so there is something to save. */
  changed: boolean;
  /** The save is on its way. */
  saving?: boolean;
}

/** The bar over Edit site. */
export function EditSiteBar({
  project,
  revision,
  changed,
  ...props
}: EditSiteBarProps & { phone: boolean }) {
  const { edit } = props.words;
  return (
    <SaveBar
      {...props}
      title={edit.title}
      detail={fill(edit.from, { project, revision: String(revision) })}
      leaveLabel={edit.back}
      discardLabel={edit.discard}
      canSave={changed}
    />
  );
}
