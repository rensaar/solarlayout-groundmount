"use client";

import { useState } from "react";
import { Field, Input } from "@rensaar/ui";
import type { SiteShape } from "../site-map";
import type { ShapeFacts } from "./obstacle-facts";

/** The shape's name, which is kept once it is finished. An empty one is no name: the old one comes back. */
export function NameField({
  shape: only,
  onChange,
  words,
}: {
  shape: SiteShape;
  onChange: (facts: ShapeFacts) => void;
  words: { details: { name: string } };
}) {
  const { details } = words;
  const [text, setText] = useState(only.name);
  const [shown, setShown] = useState(only.name);
  // Undone elsewhere, or renamed.
  if (shown !== only.name) {
    setShown(only.name);
    setText(only.name);
  }
  const save = () => {
    const name = text.trim();
    if (name === "") setText(only.name);
    else if (name !== only.name) onChange({ name });
  };
  return (
    <Field label={details.name}>
      <Input
        size="sm"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") save();
        }}
      />
    </Field>
  );
}
