"use client";

import { Field, Input } from "@rensaar/ui";
import type { SiteShape } from "../site-map";
import type { ShapeFacts } from "./obstacle-facts";
import { useAsTyped } from "./use-as-typed";

/** A plot's or an obstacle's name, used as it is typed. An empty one is not taken. */
export function NameField({
  shape,
  onChange,
  words: { details },
}: {
  shape: SiteShape;
  onChange: (facts: ShapeFacts) => void | Promise<boolean>;
  words: { details: { name: string; updated: string } };
}) {
  const name = useAsTyped({
    value: shape.name,
    read: (typed) => typed.trim() || undefined,
    onAccept: (next) => onChange({ name: next }),
  });
  return (
    <Field label={details.name}>
      <Input
        size="sm"
        value={name.shown}
        accepted={name.accepted}
        acceptedLabel={details.updated}
        onChange={(event) => {
          name.type(event.target.value);
        }}
        onBlur={name.finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") name.finish();
        }}
      />
    </Field>
  );
}
