"use client";

import { ArrowLeft, Ellipsis, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  Button,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@rensaar/ui";
import { fill } from "../../lib/words";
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
}

/** The bar over Edit site: what is edited, Undo and Redo. */
export function EditSiteBar({
  words,
  project,
  revision,
  onLeave,
  onUndo,
  onRedo,
  onDiscard,
  phone,
}: EditSiteBarProps & { phone: boolean }) {
  const { edit, wizard, review } = words;
  const from = String(revision);
  return (
    <header className="flex h-topbar-height min-w-0 items-center gap-1 border-b border-default bg-surface px-3 font-sans">
      <Button
        variant="ghost"
        iconOnly
        aria-label={edit.back}
        onClick={onLeave}
        className="shrink-0"
      >
        <Icon icon={ArrowLeft} />
      </Button>
      <div className="min-w-0 flex-1 pl-2">
        <h1 className="truncate text-md font-semibold text-strong">
          {edit.title}
        </h1>
        <p className="truncate text-xs text-muted">
          {phone
            ? fill(edit.fromShort, { revision: from })
            : fill(edit.from, { project, revision: from })}
        </p>
      </div>
      {[
        { label: wizard.undo, icon: Undo2, onClick: onUndo },
        { label: wizard.redo, icon: Redo2, onClick: onRedo },
      ].map(({ label, icon, onClick }) => (
        <Button
          key={label}
          variant="ghost"
          iconOnly={phone}
          aria-label={phone ? label : undefined}
          disabled={!onClick}
          onClick={onClick}
          className="shrink-0"
        >
          <Icon icon={icon} />
          {phone ? null : label}
        </Button>
      ))}
      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            iconOnly
            aria-label={review.more}
            className="shrink-0"
          >
            <Icon icon={Ellipsis} />
          </Button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem danger onSelect={onDiscard}>
            <Icon icon={Trash2} />
            {edit.discard}
          </MenuItem>
        </MenuContent>
      </Menu>
    </header>
  );
}
