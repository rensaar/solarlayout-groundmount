"use client";

import { useState } from "react";
import { ChevronRight, type LucideIcon, Wrench } from "lucide-react";
import { Button, Icon, Tooltip, TooltipProvider } from "@rensaar/ui";
import { type Plural, plural } from "../../lib/words";

/** What the repairs' lines say. */
export interface RepairWords {
  made: Plural;
  undo: string;
  see: string;
  hide: string;
}

/** A repair that the import made by itself. */
export interface MadeRepair {
  id: string;
  /** "A gap of 12 m in the boundary of Block A was closed." */
  text: string;
}

/** A line that leads to the shapes it is about. */
export function Line({
  icon,
  ink,
  onClick,
  isOfSelected = false,
  children,
}: {
  icon: LucideIcon;
  ink: string;
  onClick?: () => void;
  /** It is about the shape that the map shows as selected. */
  isOfSelected?: boolean;
  children: string;
}) {
  return (
    <li data-of-selected={isOfSelected || undefined}>
      <button
        type="button"
        onClick={onClick}
        className="-mx-2 flex min-h-touch w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-left hover:bg-state-hover"
      >
        <Icon icon={icon} className={`shrink-0 ${ink}`} />
        <span className="min-w-0 flex-1">{children}</span>
        <Icon icon={ChevronRight} className="shrink-0 text-muted" />
      </button>
    </li>
  );
}

/** 1 repair has its Undo on the line. Several open as a list, each with its own. */
export function Repairs({
  words,
  repairs,
  onRepair,
  onUndoRepair,
}: {
  words: RepairWords;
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
