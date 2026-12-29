"use client";

import { useState } from "react";
import { Field, Select } from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import { FactField } from "./FactField";
import type { FactLimit, LineVoltages } from "./obstacle-facts";
import type { ShapeDetailsWords } from "./words";

const NOT_KNOWN = "not-known";
const ANOTHER = "another";

/**
 * The voltage of a line, chosen from the standard ones of its current. One
 * that is not among them has a box of its own.
 */
export function VoltageField({
  value,
  mixed,
  current,
  voltages: { standard, assumed },
  limit,
  onAccept,
  words,
}: {
  value: number | undefined;
  /** Several lines are selected, and theirs differ. */
  mixed: boolean;
  current: "AC" | "DC";
  voltages: LineVoltages;
  limit: FactLimit;
  onAccept: (value: number | undefined) => void | Promise<boolean>;
  words: ShapeDetailsWords;
}) {
  const { voltage } = words.details;
  /** The person chose to type one, which the draft may not have yet. */
  const [isTyping, setTyping] = useState(false);
  const isAnother =
    isTyping || (value !== undefined && !standard.includes(value));
  const named = (kilovolts: number) =>
    fill(voltage.value[current], { value: formatCount(kilovolts) });
  return (
    <>
      <Field label={voltage.label} className="col-span-full">
        <Select
          size="sm"
          value={
            isAnother
              ? ANOTHER
              : mixed
                ? ""
                : value === undefined
                  ? NOT_KNOWN
                  : String(value)
          }
          onChange={(event) => {
            const chosen = event.target.value;
            setTyping(chosen === ANOTHER);
            if (chosen !== ANOTHER)
              void onAccept(chosen === NOT_KNOWN ? undefined : Number(chosen));
          }}
        >
          {mixed ? (
            <option value="" disabled>
              {words.details.mixed}
            </option>
          ) : null}
          <option value={NOT_KNOWN}>
            {assumed === undefined
              ? voltage.notKnown
              : fill(voltage.assumed, { value: named(assumed) })}
          </option>
          {standard.map((kilovolts) => (
            <option key={kilovolts} value={kilovolts}>
              {named(kilovolts)}
            </option>
          ))}
          <option value={ANOTHER}>{voltage.another}</option>
        </Select>
      </Field>
      {isAnother ? (
        <FactField
          label={voltage.other}
          className="col-span-full"
          unit="kV"
          // "Not known" is in the list, so an empty box changes nothing.
          limit={{ ...limit, required: true }}
          value={value}
          mixed={mixed}
          onAccept={onAccept}
          words={words}
        />
      ) : null}
    </>
  );
}
