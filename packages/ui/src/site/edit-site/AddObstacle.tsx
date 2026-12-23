"use client";

import { type ReactNode, type Ref, useId } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  Button,
  Icon,
  Radio,
  RadioGroup,
  Segment,
  SegmentedControl,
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

const formsOf = (types: readonly TypeToDraw[], type: ObstacleType) =>
  types.find((it) => it.type === type)?.forms ?? [];

/** Begins an obstacle. */
export function AddButton({
  onClick,
  words: { add },
  ref,
}: {
  onClick: () => void;
  words: EditSiteWords["edit"];
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Button ref={ref} size="sm" className="shrink-0" onClick={onClick}>
      <Icon icon={Plus} />
      {add.start}
    </Button>
  );
}

/** The panel's heading, with 1 action beside it. */
export function PanelHead({
  title,
  before,
  children,
}: {
  title: string;
  before?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-control-3xl shrink-0 items-center gap-2 border-b border-default px-4 py-2">
      {before}
      <h2 className="min-w-0 flex-1 text-lg font-semibold wrap-anywhere text-strong">
        {title}
      </h2>
      {children}
    </div>
  );
}

/** What can be drawn. Each is chosen at once, so they are buttons. */
export function ChooseType({
  types,
  onChoose,
  onCancel,
  words,
  ref,
}: {
  types: readonly TypeToDraw[];
  onChoose: (type: ObstacleType) => void;
  onCancel: () => void;
  words: EditSiteWords;
  /** The first of them, which gets the focus as they come. */
  ref?: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  const { add } = words.edit;
  return (
    <>
      <PanelHead title={add.start}>
        <Button size="sm" onClick={onCancel}>
          {words.edit.cancel}
        </Button>
      </PanelHead>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <p id={id} className="mb-2 text-sm font-medium text-strong">
          {add.choose}
        </p>
        <ul aria-labelledby={id} className="border-t border-default">
          {types.map(({ type }, i) => (
            <li key={type} className="border-b border-default">
              <button
                ref={i === 0 ? ref : undefined}
                type="button"
                onClick={() => {
                  onChoose(type);
                }}
                className="flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-sm px-3 py-1 text-left text-md text-strong hover:bg-state-hover focus-visible:focus-inside"
              >
                <Icon icon={OBSTACLES[type].icon} className="text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block">{words.shape.type[type]}</span>{" "}
                  {add.example[type] ? (
                    <span className="block text-sm text-muted">
                      {add.example[type]}
                    </span>
                  ) : null}
                </span>
                <Icon icon={ChevronRight} className="text-muted" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/**
 * What is being drawn, and what it can be drawn as. On a phone the map has the
 * room, and only the forms are there to choose.
 */
export function DrawnType({
  type,
  form,
  types,
  onChange,
  phone,
  words,
}: {
  type: ObstacleType;
  form?: DrawingForm;
  types: readonly TypeToDraw[];
  onChange: (adding: Adding) => void;
  phone: boolean;
  words: EditSiteWords;
}) {
  const { add } = words.edit;
  const forms = formsOf(types, type);
  const drawn = form ?? forms[0];
  const choice = {
    label: add.drawAs,
    value: drawn,
    onValueChange: (next: string) => {
      onChange({ type, form: next as DrawingForm });
    },
  };
  if (phone)
    return forms.length > 1 ? (
      <SegmentedControl {...choice} className="p-4">
        {forms.map((it) => (
          <Segment key={it} value={it}>
            {add.kinds[it]}
          </Segment>
        ))}
      </SegmentedControl>
    ) : null;
  return (
    <>
      <PanelHead title={add.title[type]} />
      <div className="grid content-start gap-4 overflow-y-auto p-4 text-md text-default">
        {forms.length > 1 ? (
          <RadioGroup {...choice}>
            {forms.map((it) => (
              <Radio key={it} value={it} description={add.meaning[type]?.[it]}>
                {add.kinds[it]}
              </Radio>
            ))}
          </RadioGroup>
        ) : null}
        {drawn ? <p>{add.how[drawn]}</p> : null}
      </div>
    </>
  );
}
