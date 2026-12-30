"use client";

import type { ReactNode } from "react";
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
import { afterTyping } from "../shape-details/use-as-typed";

/** The part of the app's catalog that the bar shows. */
export interface SaveBarWords {
  edit: { save: string };
  review: { more: string };
  wizard: { undo: string; redo: string };
}

export interface SaveBarProps {
  words: SaveBarWords;
  title: string;
  /** Under the title, where there is room: what is changed. */
  detail: string;
  /** Leaves the page. The draft stays. */
  onLeave: () => void;
  leaveLabel: string;
  /** Undoes the last change. Absent when there is none. */
  onUndo?: () => void;
  onRedo?: () => void;
  onDiscard: () => void;
  discardLabel: string;
  /** Absent on a screen that has its own way to go on. */
  onSave?: () => void;
  canSave: boolean;
  /** Why it cannot be saved, beside the button. */
  reason?: ReactNode;
  /** The save is on its way. */
  saving?: boolean;
  phone: boolean;
}

/** The bar over a change to the site: what is changed, Undo, Redo and Save. A phone has Redo in the menu. */
export function SaveBar({
  words: { edit, review, wizard },
  title,
  detail,
  onLeave,
  leaveLabel,
  onUndo,
  onRedo,
  onDiscard,
  discardLabel,
  onSave,
  canSave,
  reason,
  saving = false,
  phone,
}: SaveBarProps) {
  return (
    <header className="flex h-topbar-height min-w-0 items-center gap-1 border-b border-default bg-surface px-3 font-sans">
      <TooltipProvider>
        <Tooltip content={leaveLabel}>
          <Button
            variant="soft"
            iconOnly
            aria-label={leaveLabel}
            onClick={afterTyping(onLeave)}
            className="shrink-0"
          >
            <Icon icon={ArrowLeft} />
          </Button>
        </Tooltip>
      </TooltipProvider>
      <div className="min-w-0 flex-1 pl-2">
        <h1 className="truncate text-md font-semibold text-strong">{title}</h1>
        {phone ? null : <p className="truncate text-xs text-muted">{detail}</p>}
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
      {reason ? (
        <p role="status" className="px-2 text-sm text-muted">
          {reason}
        </p>
      ) : null}
      {onSave ? (
        <Button
          variant="primary"
          loading={saving}
          disabled={!canSave}
          onClick={afterTyping(onSave)}
          className="shrink-0"
        >
          {edit.save}
        </Button>
      ) : null}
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
            {discardLabel}
          </MenuItem>
        </MenuContent>
      </Menu>
    </header>
  );
}
