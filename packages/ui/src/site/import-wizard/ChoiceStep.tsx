"use client";

import { useEffect, useState } from "react";
import { cn, Radio, RadioGroup, Skeleton } from "@rensaar/ui";
import { StepPanel, type StepAction } from "./StepPanel";

/** 1 answer to a question. */
export interface Choice {
  id: string;
  label: string;
  /** What it means: "31.8 ha, the larger part". */
  detail?: string;
  /** What the main button says while it is selected. */
  action: string;
}

export interface ChoiceStepProps {
  /** Which question it is: "1 of 2". */
  kicker?: string;
  title: string;
  body: string;
  /** Names the choices for a screen reader. */
  label: string;
  /** The best answer first: it is selected. With 1 there is nothing to choose, only the button. Absent while they are read. */
  choices?: readonly [Choice, ...Choice[]];
  /** The one that is selected at first, when it is not the best one. */
  start?: string;
  /** The choice looked at, for the map to draw. */
  onLook?: (id: string) => void;
  onAnswer: (id: string) => void;
  link?: StepAction;
  back?: StepAction;
  pending?: boolean;
}

/** A question about the land: what is wrong or not certain, and the answers. Give it a `key` per question. */
export function ChoiceStep({
  label,
  choices,
  start,
  onLook,
  onAnswer,
  ...panel
}: ChoiceStepProps) {
  const [picked, setPicked] = useState<string>();
  if (!choices)
    return (
      <StepPanel {...panel} aria-busy>
        <Waiting />
      </StepPanel>
    );
  const chosen =
    choices.find(({ id }) => id === (picked ?? start)) ?? choices[0];
  return (
    <StepPanel
      {...panel}
      primary={{
        label: chosen.action,
        onClick: () => {
          onAnswer(chosen.id);
        },
      }}
    >
      {choices.length > 1 ? (
        <RadioGroup
          label={<span className="sr-only">{label}</span>}
          value={chosen.id}
          onValueChange={(id) => {
            setPicked(id);
            onLook?.(id);
          }}
        >
          {choices.map(({ id, label: name, detail }) => (
            <Radio
              key={id}
              value={id}
              description={detail}
              className={cn(
                "w-full rounded-md px-3 py-2 wrap-anywhere",
                id === chosen.id && "bg-brand-subtle",
              )}
            >
              {name}
            </Radio>
          ))}
        </RadioGroup>
      ) : null}
    </StepPanel>
  );
}

/** How long the choices may take before their place is marked, in milliseconds. */
const SOON = 300;

/** The place of the choices, once they take longer than a moment. */
function Waiting() {
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, SOON);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return isLong ? (
    <div className="grid gap-4 px-3">
      <Skeleton variant="text" className="w-2/3" />
      <Skeleton variant="text" className="w-1/2" />
      <Skeleton variant="text" className="w-2/3" />
    </div>
  ) : null;
}
