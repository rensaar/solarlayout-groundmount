"use client";

import { Field, type FieldProps, NumberInput, parseNumber } from "@rensaar/ui";
import type { FactLimit } from "./obstacle-facts";
import { useAsTyped } from "./use-as-typed";
import type { FactFieldWords } from "./words";

/** A fact that is a number, used as it is typed. */
export function FactField({
  value,
  mixed,
  unit,
  limit: { required, lowest, lowestAllowed },
  onAccept,
  words: { details },
  ...field
}: Pick<
  FieldProps,
  "label" | "help" | "className" | "optional" | "optionalLabel"
> & {
  value: number | undefined;
  /** Several obstacles are selected, and theirs differ. */
  mixed: boolean;
  unit: string;
  limit: FactLimit;
  onAccept: (value: number | undefined) => void | Promise<boolean>;
  words: FactFieldWords;
}) {
  const fact = useAsTyped<number | null>({
    value: value ?? null,
    read: (typed) => {
      if (typed === null) return required ? undefined : typed;
      return typed > lowest || (lowestAllowed && typed === lowest)
        ? typed
        : undefined;
    },
    onAccept: (next) => onAccept(next ?? undefined),
  });
  return (
    <Field {...field}>
      <NumberInput
        size="sm"
        unit={unit}
        selectOnClick
        min={lowest}
        required={required}
        value={fact.shown}
        mixed={mixed}
        placeholder={mixed ? details.mixed : undefined}
        incrementLabel={details.increase}
        decrementLabel={details.decrease}
        accepted={fact.accepted}
        acceptedLabel={details.updated}
        onValueChange={fact.type}
        onInput={(event) => {
          if (Number.isNaN(parseNumber(event.currentTarget.value))) fact.hold();
        }}
        onBlur={fact.finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") fact.finish();
        }}
      />
    </Field>
  );
}
