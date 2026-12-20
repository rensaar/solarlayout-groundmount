"use client";

import { useState } from "react";
import { cn, Radio, RadioGroup } from "@rensaar/ui";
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
  /** The best answer first: it is selected. With 1 there is nothing to choose, only the button. */
  choices: readonly [Choice, ...Choice[]];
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
  onLook,
  onAnswer,
  ...panel
}: ChoiceStepProps) {
  const [first] = choices;
  const [picked, setPicked] = useState(first.id);
  const chosen = choices.find(({ id }) => id === picked) ?? first;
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
