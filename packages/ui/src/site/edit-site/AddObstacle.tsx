"use client";

import { type Ref, useId } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  Button,
  cn,
  Field,
  Icon,
  Segment,
  SegmentedControl,
  Select,
} from "@rensaar/ui";
import type { DrawingForm } from "../../map-base";
import type { ObstacleType } from "../site-map";
import { OBSTACLES } from "../site-map/map-icons";
import type { EditSiteWords } from "./words";

/** Adding an obstacle: without a type the person is choosing 1, and with it they draw it on the map. */
export interface Adding {
  type?: ObstacleType;
  /** What it is drawn as: the first of the type's forms until the person chooses. */
  form?: DrawingForm;
}

/** An obstacle type, with what it can be drawn as, the usual form first. */
export interface TypeToDraw {
  type: ObstacleType;
  forms: readonly DrawingForm[];
}

export const formsOf = (types: readonly TypeToDraw[], type: ObstacleType) =>
  types.find((it) => it.type === type)?.forms ?? [];

/** Begins an obstacle, or the next one. */
export function AddButton({
  another,
  onClick,
  words: { add },
  className,
  ref,
}: {
  another: boolean;
  onClick: () => void;
  words: EditSiteWords["edit"];
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Button ref={ref} className={cn("w-full", className)} onClick={onClick}>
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
  types: readonly TypeToDraw[];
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
        {types.map(({ type }, i) => (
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

/**
 * What is being drawn, which can become another type or form at any time. On a
 * phone the map has the room, and only the forms are there to choose.
 */
export function DrawnType({
  type,
  form,
  types,
  another,
  onChange,
  words,
}: {
  type: ObstacleType;
  form?: DrawingForm;
  types: readonly TypeToDraw[];
  /** There is 1 already. */
  another: boolean;
  onChange: (adding: Adding) => void;
  words: EditSiteWords;
}) {
  const { add } = words.edit;
  const forms = formsOf(types, type);
  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold text-strong @max-tablet/review:hidden">
        {another ? add.next : add.start}
      </h2>
      <Field label={words.details.type} className="@max-tablet/review:hidden">
        <Select
          size="sm"
          required
          value={type}
          onChange={(event) => {
            onChange({ type: event.target.value as ObstacleType });
          }}
        >
          {types.map(({ type: value }) => (
            <option key={value} value={value}>
              {words.shape.type[value]}
            </option>
          ))}
        </Select>
      </Field>
      {forms.length > 1 ? (
        <SegmentedControl
          label={add.drawAs}
          value={form ?? forms[0]}
          onValueChange={(next) => {
            onChange({ type, form: next as DrawingForm });
          }}
        >
          {forms.map((it) => (
            <Segment key={it} value={it}>
              {add.kinds[it]}
            </Segment>
          ))}
        </SegmentedControl>
      ) : null}
    </div>
  );
}
