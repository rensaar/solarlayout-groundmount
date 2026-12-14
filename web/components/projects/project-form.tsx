"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import {
  Alert,
  Button,
  Field,
  Input,
  NumberInput,
  Textarea,
} from "@rensaar/ui";
import {
  createProject,
  updateProject,
  type ProjectFormState,
} from "@/app/(app)/projects/actions";
import { fill, megawatts } from "@/application/projects/view";
import type { Project } from "@/domain/project";
import { messages } from "@/lib/messages";

const m = messages.projects;
const f = m.form;

// The figure sent last, or else the project's. Text that is not a number is
// not kept: the field's error says what to enter.
function capacity(sent: string | undefined, current: number | undefined) {
  if (sent === undefined) return current ?? null;
  const figure = Number(sent.replace(/[,\s]/g, ""));
  return sent.trim() === "" || Number.isNaN(figure) ? null : figure;
}

type Mode =
  { kind: "create" } | { kind: "edit"; project: Project; canChange: boolean };

/**
 * A project's fields, posted to a Server Action. The backend checks every
 * rule and sends broken ones back by field. A create carries an
 * Idempotency-Key: a retry of the same submission reuses it, so it makes 1
 * project; after any error the next submission gets a new one.
 */
export function ProjectForm({ mode }: { mode: Mode }) {
  const editing = mode.kind === "edit" ? mode.project : undefined;
  const key = useRef<string | null>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: ProjectFormState, form: FormData) => {
      if (!editing) {
        key.current ??= crypto.randomUUID();
        form.set("idempotencyKey", key.current);
      }
      const next = editing
        ? await updateProject(previous, form)
        : await createProject(previous, form);
      if (Object.keys(next.errors).length > 0) key.current = null;
      return next;
    },
    { errors: {}, fields: {}, version: editing?.version },
  );

  const errors = state.errors;
  const fieldErrors = Object.keys(errors).filter((k) => k !== "form").length;
  const value = (name: string, current: string | undefined) =>
    state.fields[name] ?? current ?? "";
  const readOnly = mode.kind === "edit" && !mode.canChange;
  const copy = editing ? m.edit : m.create;

  return (
    <form
      action={formAction}
      noValidate
      aria-label={f.label}
      className="grid max-w-tablet gap-6"
    >
      {readOnly ? <Alert tone="info">{m.edit.readOnly}</Alert> : null}
      {errors.form || fieldErrors > 0 ? (
        <Alert tone="error" title={f.notSaved} role="alert">
          {errors.form ??
            (fieldErrors === 1
              ? f.oneField
              : fill(f.fields, { count: fieldErrors }))}
        </Alert>
      ) : state.savedAt ? (
        <Alert tone="success" role="status" key={state.savedAt}>
          {m.edit.saved}
        </Alert>
      ) : null}

      {editing ? (
        <>
          <input type="hidden" name="id" value={editing.id} />
          <input
            type="hidden"
            name="version"
            value={state.version ?? editing.version}
          />
        </>
      ) : null}

      <fieldset disabled={readOnly} className="m-0 grid gap-4 border-0 p-0">
        <Field label={f.name} required error={errors.name}>
          <Input
            name="name"
            autoComplete="off"
            defaultValue={value("name", editing?.name)}
          />
        </Field>
        <Field
          label={f.capacity}
          error={errors.contractedCapacityAc}
          help={f.capacityHelp}
        >
          <NumberInput
            name="contractedCapacityAc"
            unit={m.megawatts}
            min={0}
            defaultValue={capacity(
              state.fields.contractedCapacityAc,
              megawatts(editing?.contractedCapacityAc),
            )}
          />
        </Field>
        <Field label={f.offtaker} error={errors.offtaker}>
          <Input
            name="offtaker"
            autoComplete="off"
            defaultValue={value("offtaker", editing?.offtaker)}
          />
        </Field>
        <Field label={f.description} error={errors.description}>
          <Textarea
            name="description"
            rows={3}
            defaultValue={value("description", editing?.description)}
          />
        </Field>
        <Field label={f.notes} error={errors.notes}>
          <Textarea
            name="notes"
            rows={6}
            defaultValue={value("notes", editing?.notes)}
          />
        </Field>
      </fieldset>

      {readOnly ? null : (
        // Phones: full-width buttons, the primary on top.
        <div className="flex flex-col-reverse gap-2 tablet:flex-row *:w-full tablet:*:w-auto">
          <Button asChild>
            <Link href="/projects">{f.cancel}</Link>
          </Button>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? copy.submitting : copy.submit}
          </Button>
        </div>
      )}
    </form>
  );
}
