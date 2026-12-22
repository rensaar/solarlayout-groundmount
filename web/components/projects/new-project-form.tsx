"use client";

import { useRef, useState, useTransition } from "react";
import { Button, FormSection } from "@rensaar/ui";
import {
  createProject,
  type ProjectFormErrors,
} from "@/components/projects/actions";
import { NO_TEXT, isChanged } from "@/application/projects/sections";
import { Link, useUnsaved } from "@/components/leaving";
import { messages } from "@/lib/messages";
import { ContractFields, DetailsFields, NotSavedAlert } from "./project-fields";
import { useStartIn } from "./use-start-in";

const m = messages.projects.create;
const f = messages.projects.form;
const l = messages.leave;

/**
 * A new project: its basic information and its contract, with 1 button for
 * both. The backend checks every rule and sends broken ones back by field.
 * Each attempt carries an Idempotency-Key: a retry of the same text reuses it,
 * so it makes 1 project. After a refusal, or with other text, the next one
 * gets a new key, as the backend takes a key for 1 request only.
 */
export function NewProjectForm() {
  const [text, setText] = useState(NO_TEXT);
  const [errors, setErrors] = useState<ProjectFormErrors>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ text: typeof text; key: string } | null>(null);
  const [resets, setResets] = useState(0);
  const nameField = useStartIn(true);
  const typed =
    isChanged("details", text, NO_TEXT) || isChanged("contract", text, NO_TEXT);
  useUnsaved(typed ? { ...l.create, action: l.action } : undefined, () => {
    setText(NO_TEXT);
    setErrors(undefined);
    setResets((n) => n + 1);
  });

  function create() {
    startTransition(async () => {
      if (attempt.current?.text !== text)
        attempt.current = { text, key: crypto.randomUUID() };
      const refused = await createProject({
        fields: text,
        idempotencyKey: attempt.current.key,
      });
      if (!refused) return;
      attempt.current = null;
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
          {/* A new field after leaving: it drops text that is not a number. */}
          <ContractFields key={resets} {...fields} />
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
