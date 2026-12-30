"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { ChevronDown, TriangleAlert } from "lucide-react";
import { Button, Checkbox, cn, Icon } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import { rowOf } from "../edit-site/SiteItems";
import { type HandObstacles, HandSection, SectionHead } from "./HandObstacles";
import { StepPanel } from "./StepPanel";
import { TickRow } from "./TickRow";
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
  /** The one that the person looks at, here or on the map. Its group opens. */
  lookedAtId?: string;
  onLook: (id: string) => void;
  /** The `ShapeCard` of it. */
  card?: ReactNode;
  /** Mark more shapes. */
  onMore: () => void;
  /** Goes to the screen of this step before it. The steps in the bar lead to the others. */
  onBack?: () => void;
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
  lookedAtId,
  onLook,
  card,
  onMore,
  onBack,
  pending = false,
}: ObstacleGroupsStepProps) {
  const say = words.wizard.obstacles;
  const out = new Set(cleared);
  const panel = useRef<HTMLElement>(null);
  const inFile = groups.flatMap(({ obstacles }) => obstacles);
  const keep = (ids: readonly string[], on: boolean) => {
    const next = new Set(out);
    for (const id of ids)
      if (on) next.delete(id);
      else next.add(id);
    onClearedChange([...next]);
  };
  // One that was chosen on the map comes into view.
  useEffect(() => {
    if (lookedAtId !== undefined)
      panel.current
        ?.querySelector(rowOf(lookedAtId))
        ?.scrollIntoView({ block: "nearest" });
  }, [lookedAtId]);
  return (
    <StepPanel
      ref={panel}
      card={card}
      title={title}
      body={body}
      link={{ label: say.groups.more, onClick: onMore }}
      back={onBack && { label: words.wizard.back, onClick: onBack }}
      pending={pending}
    >
      <HandSection
        words={words}
        byHand={byHand}
        leftOut={leftOut}
        onLook={onLook}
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
                lookedAtId={lookedAtId}
                onLook={onLook}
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
  lookedAtId,
  onLook,
}: {
  words: ObstacleGroupsWords;
  group: ObstacleGroup;
  isKept: (id: string) => boolean;
  onKeep: (ids: readonly string[], on: boolean) => void;
  lookedAtId: string | undefined;
  onLook: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(PAGE);
  const lookedAt = obstacles.findIndex(({ id }) => id === lookedAtId);
  // What is looked at is there, however far down it is. The person can still close the group.
  const [revealed, setRevealed] = useState<string>();
  if (revealed !== lookedAtId) {
    setRevealed(lookedAtId);
    if (lookedAt !== -1) setOpen(true);
  }
  const shown = Math.max(asked, lookedAt + 1);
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
            <TickRow
              key={it.id}
              id={it.id}
              name={it.name}
              note={it.missing ? undefined : it.note}
              isTicked={isKept(it.id)}
              onTick={(on) => {
                onKeep([it.id], on);
              }}
              isLookedAt={it.id === lookedAtId}
              onLook={onLook}
            >
              {it.missing ? (
                <span className="flex items-center gap-1 text-sm text-warning">
                  <Icon icon={TriangleAlert} size="sm" />
                  {it.missing}
                </span>
              ) : null}
            </TickRow>
          ))}
          {rest > 0 ? (
            <li>
              <Button
                variant="link"
                onClick={() => {
                  setAsked(shown + PAGE);
                }}
              >
                {plural(rest, words.wizard.obstacles.groups.rest)}
              </Button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}
