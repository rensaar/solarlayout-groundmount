"use client";

import { useState } from "react";
import { Combine, Layers, type LucideIcon, Wrench } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import type { SolvedOverlapWords } from "./words";

/** What happened to overlaps of 1 kind. */
export interface SolvedGroup {
  /** The import gave a strip away, a plot keeps the land, or the plots were joined. */
  kind: "strip" | "kept" | "joined";
  /** What several say together: "3 strips went to the larger plot." */
  summary: string;
  lines: readonly {
    id: string;
    /** "Plot A keeps the 1.8 ha it shared with Plot B." */
    text: string;
    /** Names the 2 plots to ask about again. Absent for what is not asked again. */
    pair?: string;
  }[];
}

const ICONS: Record<SolvedGroup["kind"], LucideIcon> = {
  strip: Wrench,
  kept: Layers,
  joined: Combine,
};

/** 1 line for each kind, to put in a list. Several of a kind open below their number. */
export function SolvedOverlaps({
  groups,
  onChange,
  words,
}: {
  groups: readonly SolvedGroup[];
  onChange: ((pair: string) => void) | undefined;
  words: SolvedOverlapWords;
}) {
  return groups.map((group) => (
    <Group key={group.kind} group={group} onChange={onChange} words={words} />
  ));
}

function Group({
  group: { kind, summary, lines },
  onChange,
  words: {
    wizard: { check, overlap },
  },
}: {
  group: SolvedGroup;
  onChange: ((pair: string) => void) | undefined;
  words: SolvedOverlapWords;
}) {
  const [open, setOpen] = useState(false);
  const [only, ...others] = lines;
  if (!only) return null;
  const line = ({ text, pair }: SolvedGroup["lines"][number]) => (
    <>
      <span className="min-w-0 flex-1 py-1 wrap-anywhere">{text}</span>
      {onChange && pair !== undefined ? (
        <Button
          variant="link"
          className="shrink-0"
          // The same word is on every line, so each says which one it is about.
          aria-label={fill(overlap.changeOne, { text })}
          onClick={() => {
            onChange(pair);
          }}
        >
          {overlap.change}
        </Button>
      ) : null}
    </>
  );
  return (
    <>
      <li className="flex min-h-touch items-center gap-2">
        <Icon icon={ICONS[kind]} className="shrink-0 text-muted" />
        {others.length === 0 ? (
          line(only)
        ) : (
          <>
            <span className="min-w-0 flex-1 py-1">{summary}</span>
            <Button
              variant="link"
              className="shrink-0"
              aria-expanded={open}
              onClick={() => {
                setOpen(!open);
              }}
            >
              {open ? check.repairs.hide : check.repairs.see}
            </Button>
          </>
        )}
      </li>
      {open && others.length > 0
        ? lines.map((it) => (
            <li
              key={it.id}
              className="flex min-h-touch items-center gap-2 pl-6 text-sm"
            >
              {line(it)}
            </li>
          ))
        : null}
    </>
  );
}
