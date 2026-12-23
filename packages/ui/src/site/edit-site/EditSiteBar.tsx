"use client";

import { ArrowLeft, Ellipsis, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  Button,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Tooltip,
  TooltipProvider,
} from "@rensaar/ui";
import { fill } from "../../lib/words";
import { afterTyping } from "../shape-details/use-as-typed";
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

/** The bar over Edit site: what is edited, Undo, Redo and Save. A phone has Redo in the menu. */
export function EditSiteBar({
  words,
  project,
  revision,
  onLeave,
  onUndo,
  onRedo,
  onDiscard,
  onSave,
  changed,
  saving = false,
  phone,
}: EditSiteBarProps & { phone: boolean }) {
  const { edit, wizard, review } = words;
  return (
    <header className="flex h-topbar-height min-w-0 items-center gap-1 border-b border-default bg-surface px-3 font-sans">
      <TooltipProvider>
        <Tooltip content={edit.back}>
          <Button
            variant="soft"
            iconOnly
            aria-label={edit.back}
            onClick={onLeave}
            className="shrink-0"
          >
            <Icon icon={ArrowLeft} />
          </Button>
        </Tooltip>
      </TooltipProvider>
      <div className="min-w-0 flex-1 pl-2">
        <h1 className="truncate text-md font-semibold text-strong">
          {edit.title}
        </h1>
        {phone ? null : (
          <p className="truncate text-xs text-muted">
            {fill(edit.from, { project, revision: String(revision) })}
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        iconOnly={phone}
        aria-label={phone ? wizard.undo : undefined}
        disabled={!onUndo}
        onClick={afterTyping(onUndo)}
        className="shrink-0"
      >
        <Icon icon={Undo2} />
        {phone ? null : wizard.undo}
      </Button>
      {phone ? null : (
        <Button
          variant="ghost"
          disabled={!onRedo}
          onClick={afterTyping(onRedo)}
          className="shrink-0"
        >
          <Icon icon={Redo2} />
          {wizard.redo}
        </Button>
      )}
      <Button
        variant="primary"
        loading={saving}
        disabled={!changed}
        onClick={afterTyping(onSave)}
        className="shrink-0"
      >
        {edit.save}
      </Button>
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
          {phone ? (
            <MenuItem disabled={!onRedo} onSelect={afterTyping(onRedo)}>
              <Icon icon={Redo2} />
              {wizard.redo}
            </MenuItem>
          ) : null}
          <MenuItem danger onSelect={onDiscard}>
            <Icon icon={Trash2} />
            {edit.discard}
          </MenuItem>
        </MenuContent>
      </Menu>
    </header>
  );
}
