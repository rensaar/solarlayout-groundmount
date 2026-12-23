"use client";

import { Field, type FieldProps, NumberInput, parseNumber } from "@rensaar/ui";
import { useAsTyped } from "./use-as-typed";
import type { ShapeDetailsWords } from "./words";

/** A fact that is a number, used as it is typed. */
export function FactField({
  value,
  mixed,
  unit,
  required = false,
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
  /** It always has a value, so an empty box changes nothing. */
  required?: boolean;
  onAccept: (value: number | undefined) => void | Promise<boolean>;
  words: ShapeDetailsWords;
}) {
  const fact = useAsTyped<number | null>({
    value: value ?? null,
    // The box marks one below 0 itself.
    read: (typed) =>
      (typed === null && required) || (typed ?? 0) < 0 ? undefined : typed,
    onAccept: (next) => onAccept(next ?? undefined),
  });
  return (
    <Field {...field}>
      <NumberInput
        size="sm"
        unit={unit}
        min={0}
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
