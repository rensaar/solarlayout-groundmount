"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Button, FormSection } from "@rensaar/ui";
import {
  createProject,
  type ProjectFormErrors,
} from "@/app/(app)/projects/actions";
import { NO_TEXT } from "@/application/projects/sections";
import { messages } from "@/lib/messages";
import { ContractFields, DetailsFields, NotSavedAlert } from "./project-fields";
import { useStartIn } from "./use-start-in";

const m = messages.projects.create;
const f = messages.projects.form;

/**
 * A new project: its basic information and its contract, with 1 button for
 * both. The backend checks every rule and sends broken ones back by field.
 * Each attempt carries an Idempotency-Key: a retry of the same attempt reuses
 * it, so it makes 1 project; after a refusal the next one gets a new key.
 */
export function NewProjectForm() {
  const [text, setText] = useState(NO_TEXT);
  const [errors, setErrors] = useState<ProjectFormErrors>();
  const [pending, startTransition] = useTransition();
  const key = useRef<string | null>(null);
  const nameField = useStartIn(true);

  function create() {
    startTransition(async () => {
      key.current ??= crypto.randomUUID();
      const refused = await createProject({
        fields: text,
        idempotencyKey: key.current,
      });
      key.current = null;
      startTransition(() => setErrors(refused.errors));
    });
  }

  const fields = {
    text,
    errors,
    readOnly: pending,
    onType: (field: keyof typeof text, value: string) =>
      setText((now) => ({ ...now, [field]: value })),
  };
  return (
    <form
      noValidate
      aria-label={m.title}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) create();
      }}
    >
      {errors && !pending ? (
        <NotSavedAlert title={m.notCreated} errors={errors} />
      ) : null}
      <div>
        <FormSection card title={f.details.title} description={f.details.body}>
          <DetailsFields {...fields} nameField={nameField} />
        </FormSection>
        <FormSection
          card
          title={f.contract.title}
          description={f.contract.body}
        >
          <ContractFields {...fields} />
        </FormSection>
      </div>
      <div className="flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
        <Button asChild>
          <Link href="/projects">{f.cancel}</Link>
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? m.submitting : m.submit}
        </Button>
      </div>
    </form>
  );
}
