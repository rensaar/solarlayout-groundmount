"use client";

import { type Ref, useId } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Button, Field, Icon, Select } from "@rensaar/ui";
import type { ObstacleType } from "../site-map";
import { OBSTACLES } from "../site-map/map-icons";
import type { EditSiteWords } from "./words";

/** Adding an obstacle: without a type the person is choosing 1, and with it they draw it on the map. */
export interface Adding {
  type?: ObstacleType;
}

/** Begins an obstacle, or the next one. */
export function AddButton({
  another,
  onClick,
  words: { add },
  ref,
}: {
  another: boolean;
  onClick: () => void;
  words: EditSiteWords["edit"];
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Button ref={ref} className="w-full" onClick={onClick}>
      <Icon icon={Plus} />
      {another ? add.another : add.start}
    </Button>
  );
}

/** What can be drawn, each to choose at once. */
export function ChooseType({
  types,
  onChoose,
  words,
  ref,
}: {
  types: readonly ObstacleType[];
  onChoose: (type: ObstacleType) => void;
  words: EditSiteWords;
  /** The first of them, which gets the focus as they come. */
  ref?: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <h2 id={id} className="text-lg font-semibold text-strong">
        {words.edit.add.choose}
      </h2>
      <ul className="border-t border-default">
        {types.map((type, i) => (
          <li key={type} className="border-b border-default">
            <button
              ref={i === 0 ? ref : undefined}
              type="button"
              onClick={() => {
                onChoose(type);
              }}
              className="flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-sm px-3 text-left text-md text-strong hover:bg-state-hover focus-visible:focus-inside"
            >
              <Icon icon={OBSTACLES[type].icon} className="text-muted" />
              <span className="min-w-0 flex-1">{words.shape.type[type]}</span>
              <Icon icon={ChevronRight} className="text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What is being drawn, which can become another type at any time. */
export function DrawnType({
  type,
  types,
  another,
  onChange,
  words,
}: {
  type: ObstacleType;
  types: readonly ObstacleType[];
  /** There is 1 already. */
  another: boolean;
  onChange: (type: ObstacleType) => void;
  words: EditSiteWords;
}) {
  const { add } = words.edit;
  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold text-strong">
        {another ? add.next : add.start}
      </h2>
      <Field label={words.details.type}>
        <Select
          size="sm"
          required
          value={type}
          onChange={(event) => {
            onChange(event.target.value as ObstacleType);
          }}
        >
          {types.map((value) => (
            <option key={value} value={value}>
              {words.shape.type[value]}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
