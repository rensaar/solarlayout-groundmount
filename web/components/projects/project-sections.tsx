"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button, FormSection } from "@rensaar/ui";
import {
  updateContract,
  updateDetails,
  type NotSaved,
} from "@/components/projects/actions";
import {
  isChanged,
  textOf,
  withSection,
  type Section,
} from "@/application/projects/sections";
import { fill } from "@/application/projects/view";
import { useLeaving, useUnsaved } from "@/components/leaving";
import { notify } from "@/components/notices";
import type { Project, ProjectField } from "@/domain/project";
import { messages } from "@/lib/messages";
import { ContractFields, DetailsFields, NotSavedAlert } from "./project-fields";
import { useRefuse } from "./refusal";
import { useStartIn } from "./use-start-in";

const m = messages.projects.edit;
const f = messages.projects.form;
const l = messages.leave;

/** What leaving loses, by the names of the sections with changes. */
function lost(
  words: { one: string; both: string },
  changed: Section[],
): string {
  const [first = "", second] = changed.map((section) => f[section].title);
  return second === undefined
    ? fill(words.one, { section: first })
    : fill(words.both, { first, second });
}

const SAVE = { details: updateDetails, contract: updateContract };

/**
 * A project's basic information and its contract, each saved on its own. A
 * save leaves the other section's unsaved text in place, and the next save of
 * either is made from the version that this one gave. While nothing is unsaved,
 * the sections take a newer project that the page gets.
 */
export function ProjectSections({
  project,
  startInName,
}: {
  project: Project;
  /** Whether the page opens with the cursor in the name. */
  startInName: boolean;
}) {
  const [current, setCurrent] = useState(project);
  const [text, setText] = useState(() => textOf(project));
  const [refused, setRefused] = useState<Partial<Record<Section, NotSaved>>>(
    {},
  );
  const [sent, setSent] = useState<Section>();
  const [discards, setDiscards] = useState(0);
  const [pending, startTransition] = useTransition();
  const nameField = useStartIn(startInName);
  const refuse = useRefuse();
  const { leave } = useLeaving();

  const saved = textOf(current);
  // The page stays while the person is elsewhere, and can get a newer project
  // when it shows again. Unsaved text keeps the version it was typed on, so
  // its save says that the project changed.
  if (
    project.version > current.version &&
    !isChanged("details", text, saved) &&
    !isChanged("contract", text, saved)
  ) {
    setCurrent(project);
    setText(textOf(project));
    setRefused({});
  }

  function save(section: Section) {
    if (pending || !isChanged(section, text, saved)) return;
    setSent(section);
    startTransition(async () => {
      const outcome = await SAVE[section]({
        project: { id: current.id, version: current.version },
        fields: text,
      });
      if (!outcome) return;
      startTransition(() => {
        refuse("refusal" in outcome ? outcome.refusal : undefined);
        if ("refusal" in outcome) return;
        setRefused((now) => ({
          ...now,
          [section]: outcome.ok ? undefined : outcome,
        }));
        if (!outcome.ok) return;
        const { project } = outcome;
        setCurrent(project);
        setText((now) => withSection(section, now, textOf(project)));
        notify({ title: m.saved, text: project.name });
      });
    });
  }

  function discard(section: Section) {
    setText((now) => withSection(section, now, saved));
    setRefused((now) => ({ ...now, [section]: undefined }));
    setDiscards((n) => n + 1);
  }

  const changed = (["details", "contract"] as const).filter((section) =>
    isChanged(section, text, saved),
  );
  useUnsaved(
    changed.length > 0
      ? { title: l.title, text: lost(l, changed), action: l.action }
      : undefined,
    () => changed.forEach(discard),
  );

  const reload = () =>
    leave(() => window.location.reload(), {
      title: l.reload.title,
      text: lost(l.reload, changed),
      action: l.reload.action,
    });

  const sectionProps = (section: Section) => ({
    id: section,
    refused: refused[section],
    changed: isChanged(section, text, saved),
    saving: pending && sent === section,
    onSave: () => save(section),
    onDiscard: () => discard(section),
    onReload: reload,
  });
  const fieldProps = (section: Section) => ({
    text,
    errors: refused[section]?.errors,
    readOnly: pending && sent === section,
    onType: (field: ProjectField, value: string) =>
      setText((now) => ({ ...now, [field]: value })),
  });
  return (
    <>
      <EditSection {...sectionProps("details")}>
        <DetailsFields {...fieldProps("details")} nameField={nameField} />
      </EditSection>
      <EditSection {...sectionProps("contract")}>
        {/* A new field after Discard: it drops text that is not a number. */}
        <ContractFields key={discards} {...fieldProps("contract")} />
      </EditSection>
    </>
  );
}

/** A section's card, which saves on its own. */
function EditSection({
  id,
  refused,
  changed,
  saving,
  onSave,
  onDiscard,
  onReload,
  children,
}: {
  id: Section;
  refused?: NotSaved;
  changed: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onReload: () => void;
  children: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const form = `${id}-form`;
  return (
    <FormSection
      ref={section}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="outline-hidden"
      card
      title={<span id={`${id}-title`}>{f[id].title}</span>}
      description={f[id].body}
      save={{
        unsaved: changed,
        saving,
        message: m.unsaved,
        discardLabel: m.discard,
        saveLabel: saving ? m.submitting : m.submit,
        form,
        onDiscard: () => {
          // Discard makes the contract's fields again, so the one that had the
          // focus is gone: the section takes it.
          section.current?.focus({ preventScroll: true });
          onDiscard();
        },
      }}
    >
      {refused && !saving ? (
        <NotSavedAlert
          title={f.notSaved}
          errors={refused.errors}
          actions={
            refused.stale ? (
              <Button size="sm" onClick={onReload}>
                {m.reload}
              </Button>
            ) : undefined
          }
        />
      ) : null}
      <form
        id={form}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        {children}
      </form>
    </FormSection>
  );
}
