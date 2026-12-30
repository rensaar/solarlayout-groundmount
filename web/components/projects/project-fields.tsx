import type { ReactNode, Ref } from "react";
import {
  Alert,
  Field,
  Input,
  NumberInput,
  Radio,
  RadioGroup,
  Textarea,
} from "@rensaar/ui";
import type { ProjectFormErrors } from "@/components/projects/actions";
import { figureOf, type ProjectText } from "@/application/projects/sections";
import { fill } from "@/application/projects/view";
import type { ProjectField } from "@/domain/project";
import { messages } from "@/lib/messages";

const m = messages.projects;
const f = m.form;

interface FieldsProps {
  text: ProjectText;
  onType: (field: ProjectField, value: string) => void;
  errors?: ProjectFormErrors;
  /** While the text is being sent. */
  readOnly: boolean;
}

/** A project's name, description and notes. */
export function DetailsFields({
  text,
  onType,
  errors = {},
  readOnly,
  nameField,
}: FieldsProps & { nameField: Ref<HTMLInputElement> }) {
  return (
    <>
      <Field label={f.name} required error={errors.name}>
        <Input
          ref={nameField}
          autoComplete="off"
          readOnly={readOnly}
          value={text.name}
          onChange={(e) => onType("name", e.target.value)}
        />
      </Field>
      <Field
        label={f.description}
        optional
        optionalLabel={f.optional}
        error={errors.description}
      >
        <Textarea
          rows={3}
          readOnly={readOnly}
          value={text.description}
          onChange={(e) => onType("description", e.target.value)}
        />
      </Field>
      <Field
        label={f.notes}
        optional
        optionalLabel={f.optional}
        error={errors.notes}
      >
        <Textarea
          rows={4}
          readOnly={readOnly}
          value={text.notes}
          onChange={(e) => onType("notes", e.target.value)}
        />
      </Field>
    </>
  );
}

// The value of the choice that no kind is known: the form's text for it is
// empty, and a radio needs a value.
const NOT_SET = "notSet";
const KINDS = ["tender", "ppa", "captive", NOT_SET] as const;

/** How the project came about, and the AC capacity that was agreed. */
export function ContractFields({
  text,
  onType,
  errors = {},
  readOnly,
}: FieldsProps) {
  const figure = figureOf(text.capacityAc);
  return (
    <>
      <RadioGroup
        label={f.kind}
        error={errors.kind}
        disabled={readOnly}
        value={text.kind || NOT_SET}
        onValueChange={(kind) => onType("kind", kind === NOT_SET ? "" : kind)}
      >
        {KINDS.map((kind) => (
          <Radio key={kind} value={kind} description={f.kinds[kind].about}>
            {f.kinds[kind].name}
          </Radio>
        ))}
      </RadioGroup>
      <Field
        label={f.capacity}
        optional
        optionalLabel={f.optional}
        error={errors.capacityAc}
        help={f.capacityHelp}
      >
        <NumberInput
          invalidMessage={f.errors.invalid}
          selectOnClick
          unit={m.megawatts}
          min={0}
          readOnly={readOnly}
          value={Number.isNaN(figure) ? null : figure}
          // onInput has the text also when it is not a number, for the error to
          // name; onValueChange has the figure that the arrow keys step to.
          onInput={(e) => onType("capacityAc", e.currentTarget.value)}
          onValueChange={(n) =>
            onType("capacityAc", n === null ? "" : String(n))
          }
        />
      </Field>
    </>
  );
}

// The button that was pressed may be below the message, out of its sight.
const show = (alert: HTMLElement | null) =>
  alert?.scrollIntoView({ block: "nearest" });

/** Why a form was not saved: its own reason, or how many fields to change. */
export function NotSavedAlert({
  title,
  errors,
  actions,
}: {
  title: string;
  errors: ProjectFormErrors;
  actions?: ReactNode;
}) {
  const count = Object.keys(errors).length;
  return (
    <Alert
      ref={show}
      tone="danger"
      role="alert"
      title={title}
      actions={actions}
      className="scroll-my-24"
    >
      {errors.form ?? (count === 1 ? f.oneField : fill(f.fields, { count }))}
    </Alert>
  );
}
