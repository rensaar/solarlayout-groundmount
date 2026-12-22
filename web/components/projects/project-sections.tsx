"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Button, FormSection, Toast } from "@rensaar/ui";
import { updateProject, type NotSaved } from "@/app/(app)/projects/actions";
import {
  isChanged,
  textOf,
  withSection,
  type Section,
} from "@/application/projects/sections";
import type { Project, ProjectField } from "@/domain/project";
import { messages } from "@/lib/messages";
import { ContractFields, DetailsFields, NotSavedAlert } from "./project-fields";
import { useStartIn } from "./use-start-in";

const m = messages.projects.edit;
const f = messages.projects.form;

/**
 * A project's basic information and its contract, each saved on its own. A
 * save sends the other section's last saved values and leaves its unsaved
 * text in place; the next save is made from the version that this one gave.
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
  const [toast, setToast] = useState(false);
  const [discards, setDiscards] = useState(0);
  const [pending, startTransition] = useTransition();
  const nameField = useStartIn(startInName);
  // Next.js keeps the page while it is hidden: without this, the message
  // would show again when the person comes back.
  useLayoutEffect(() => () => setToast(false), []);

  const saved = textOf(current);

  function save(section: Section) {
    if (pending || !isChanged(section, text, saved)) return;
    setSent(section);
    setToast(false);
    startTransition(async () => {
      const outcome = await updateProject({
        id: current.id,
        version: current.version,
        fields: withSection(section, saved, text),
      });
      startTransition(() => {
        setRefused((now) => ({
          ...now,
          [section]: outcome.ok ? undefined : outcome,
        }));
        if (!outcome.ok) return;
        const { project } = outcome;
        setCurrent(project);
        setText((now) => withSection(section, now, textOf(project)));
        setToast(true);
      });
    });
  }

  function discard(section: Section) {
    setText((now) => withSection(section, now, saved));
    setRefused((now) => ({ ...now, [section]: undefined }));
    setDiscards((n) => n + 1);
  }

  const sectionProps = (section: Section) => ({
    id: section,
    refused: refused[section],
    changed: isChanged(section, text, saved),
    busy: pending,
    saving: pending && sent === section,
    onSave: () => save(section),
    onDiscard: () => discard(section),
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
      <Toast
        tone="success"
        open={toast}
        onOpenChange={setToast}
        description={current.name}
        dismissLabel={messages.states.close}
      >
        {m.saved}
      </Toast>
    </>
  );
}

/** A section's card, with its buttons while it holds unsaved changes. */
function EditSection({
  id,
  refused,
  changed,
  busy,
  saving,
  onSave,
  onDiscard,
  children,
}: {
  id: Section;
  refused?: NotSaved;
  changed: boolean;
  /** A save is under way, of this section or the other one. */
  busy: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  children: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const form = `${id}-form`;
  // The buttons leave once nothing is unsaved, so the section takes the focus.
  const hold = () => section.current?.focus({ preventScroll: true });
  return (
    <FormSection
      ref={section}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="outline-hidden"
      card
      title={<span id={`${id}-title`}>{f[id].title}</span>}
      description={f[id].body}
      footer={
        changed ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {saving ? null : (
              <>
                <span className="w-full font-sans text-sm text-muted tablet:mr-auto tablet:w-auto">
                  {m.unsaved}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-1 tablet:flex-none"
                  onClick={() => {
                    hold();
                    onDiscard();
                  }}
                >
                  {m.discard}
                </Button>
              </>
            )}
            <Button
              type="submit"
              form={form}
              variant="primary"
              size="sm"
              className="flex-1 tablet:flex-none"
              disabled={busy}
            >
              {saving ? m.submitting : m.submit}
            </Button>
          </div>
        ) : undefined
      }
    >
      {refused && !saving ? (
        <NotSavedAlert
          title={f.notSaved}
          errors={refused.errors}
          actions={
            refused.stale ? (
              <Button size="sm" onClick={() => window.location.reload()}>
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
          if (changed) hold();
          onSave();
        }}
      >
        {children}
      </form>
    </FormSection>
  );
}
