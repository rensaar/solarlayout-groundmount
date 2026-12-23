"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, TriangleAlert } from "lucide-react";
import { Button, Checkbox, cn, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, type Plural, plural } from "../../lib/words";
import { type HandObstacles, HandSection, SectionHead } from "./HandObstacles";
import { StepPanel } from "./StepPanel";
import type { ObstacleGroupsWords } from "./words";

export interface GroupedObstacle {
  id: string;
  name: string;
  /** Beside its name: "220 kV". */
  note?: string;
  /** What it still lacks: "No type". */
  missing?: string;
}

/** The obstacles of 1 type. */
export interface ObstacleGroup {
  id: string;
  /** "Transmission lines". */
  name: string;
  /** "Not changed". */
  note?: string;
  obstacles: readonly GroupedObstacle[];
}

export interface ObstacleGroupsStepProps {
  words: ObstacleGroupsWords;
  title: string;
  body: string;
  groups: readonly ObstacleGroup[];
  /** The ones that the person added by hand and that this land keeps. They are removed 1 at a time. */
  byHand?: HandObstacles;
  /** How many added by hand are left out, in a sentence. */
  leftOut?: string;
  /** The ids of the ones that the person says are no obstacle. */
  cleared: readonly string[];
  onClearedChange: (ids: string[]) => void;
  /** Opens 1 to correct it. Absent while they are only suggested, so there is nothing to correct yet. */
  onOpen?: (id: string) => void;
  /** What the main button says it does with them. Goes on with them when absent. */
  action?: Plural;
  /** Mark more shapes. */
  onMore: () => void;
  onBack: () => void;
  onNext: () => void;
  pending?: boolean;
}

/** Rows shown at a time: a file can have thousands of 1 type. */
const PAGE = 100;

/** Obstacles that are selected already, by type: the person clears what is none. */
export function ObstacleGroupsStep({
  words,
  title,
  body,
  groups,
  byHand,
  leftOut,
  cleared,
  onClearedChange,
  onOpen,
  action = words.wizard.obstacles.keep,
  onMore,
  onBack,
  onNext,
  pending = false,
}: ObstacleGroupsStepProps) {
  const say = words.wizard.obstacles;
  const out = new Set(cleared);
  const panel = useRef<HTMLElement>(null);
  const inFile = groups.flatMap(({ obstacles }) => obstacles);
  const kept =
    inFile.filter(({ id }) => !out.has(id)).length +
    (byHand?.shapes.length ?? 0);
  const keep = (ids: readonly string[], on: boolean) => {
    const next = new Set(out);
    for (const id of ids)
      if (on) next.delete(id);
      else next.add(id);
    onClearedChange([...next]);
  };
  return (
    <StepPanel
      ref={panel}
      title={title}
      body={body}
      link={{ label: say.groups.more, onClick: onMore }}
      back={{ label: words.wizard.back, onClick: onBack }}
      primary={{
        label: kept === 0 ? say.without : plural(kept, action),
        onClick: onNext,
      }}
      pending={pending}
    >
      <HandSection
        words={words}
        byHand={byHand}
        leftOut={leftOut}
        onOpen={onOpen}
        panel={panel}
        pending={pending}
      />
      {groups.length > 0 ? (
        <div>
          {byHand ? (
            <SectionHead title={say.byHand.inFile} count={inFile.length} />
          ) : null}
          <ul aria-label={say.groups.label} className="grid">
            {groups.map((group) => (
              <Group
                key={group.id}
                words={words}
                group={group}
                isKept={(id) => !out.has(id)}
                onKeep={keep}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </StepPanel>
  );
}

function Group({
  words,
  group: { name, note, obstacles },
  isKept,
  onKeep,
  onOpen,
}: {
  words: ObstacleGroupsWords;
  group: ObstacleGroup;
  isKept: (id: string) => boolean;
  onKeep: (ids: readonly string[], on: boolean) => void;
  onOpen?: (id: string) => void;
}) {
  const { groups: say } = words.wizard.obstacles;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const kept = obstacles.filter(({ id }) => isKept(id)).length;
  const rest = Math.min(PAGE, obstacles.length - shown);
  // What still lacks a fact is said on the closed group too.
  const lacks = obstacles.find(({ missing }) => missing)?.missing;
  return (
    <li>
      <div className="flex min-h-touch items-center gap-2 py-1">
        <div className="min-w-0 flex-1">
          <Checkbox
            checked={kept === obstacles.length}
            indeterminate={kept > 0 && kept < obstacles.length}
            description={open ? note : (lacks ?? note)}
            onCheckedChange={() => {
              onKeep(
                obstacles.map(({ id }) => id),
                kept < obstacles.length,
              );
            }}
          >
            {name}
          </Checkbox>
        </div>
        <span className="text-xs text-muted tabular-nums">
          {formatCount(obstacles.length)}
        </span>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-expanded={open}
          aria-label={fill(open ? words.list.collapse : words.list.expand, {
            name,
          })}
          onClick={() => {
            setOpen(!open);
          }}
        >
          <Icon
            icon={ChevronDown}
            className={cn("transition-transform", !open && "-rotate-90")}
          />
        </Button>
      </div>
      {open ? (
        <ul aria-label={name} className="grid pl-6">
          {obstacles.slice(0, shown).map((it) => (
            <li key={it.id} className="flex min-h-touch items-center gap-2">
              <div className="min-w-0 flex-1 wrap-anywhere">
                <Checkbox
                  checked={isKept(it.id)}
                  description={it.missing ? undefined : it.note}
                  onCheckedChange={(on) => {
                    onKeep([it.id], on);
                  }}
                >
                  {it.name}
                </Checkbox>
                {it.missing ? (
                  <p className="flex items-center gap-1 pl-6 text-sm text-warning">
                    <Icon icon={TriangleAlert} size="sm" />
                    {it.missing}
                  </p>
                ) : null}
              </div>
              {onOpen ? (
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={fill(say.open, { name: it.name })}
                  onClick={() => {
                    onOpen(it.id);
                  }}
                >
                  <Icon icon={ChevronRight} />
                </Button>
              ) : null}
            </li>
          ))}
          {rest > 0 ? (
            <li>
              <Button
                variant="link"
                onClick={() => {
                  setShown(shown + PAGE);
                }}
              >
                {plural(rest, say.rest)}
              </Button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}
