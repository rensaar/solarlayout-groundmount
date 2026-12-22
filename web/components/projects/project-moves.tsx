"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormSection,
  Icon,
  Text,
} from "@rensaar/ui";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import {
  archiveProject,
  deleteProject,
  restoreProject,
} from "@/components/projects/actions";
import { fill, formatDate } from "@/application/projects/view";
import { useLeaving } from "@/components/leaving";
import { notify } from "@/components/notices";
import type { Project } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectsPath } from "@/lib/routes";
import { useRefuse } from "./refusal";

const m = messages.projects;

export type Moved = Pick<Project, "id" | "name" | "version">;

const MOVES = {
  archive: { action: archiveProject, done: m.archive.done },
  restore: { action: restoreProject, done: m.restore.done },
  delete: { action: deleteProject, done: m.delete.done },
};

/**
 * Archives, restores or deletes a project, then confirms it and goes to
 * `then`. A refusal shows at the top of the page.
 */
export function useMove(
  project: Moved,
  move: keyof typeof MOVES,
  then?: Route,
): { pending: boolean; run: (after?: () => void) => void } {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const refuse = useRefuse();
  const { action, done } = MOVES[move];
  return {
    pending,
    run: (after) =>
      startTransition(async () => {
        const outcome = await action({
          id: project.id,
          version: project.version,
        });
        if (!outcome) return;
        startTransition(() => {
          after?.();
          refuse(outcome.ok ? undefined : outcome.refusal);
          if (!outcome.ok) return;
          notify({ title: done, text: project.name });
          if (then) router.push(then);
        });
      }),
  };
}

interface AskProps {
  project: Moved;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks before a project is archived or deleted, then goes to the list it was in. */
export function AskToMove({
  move,
  project,
  open,
  onOpenChange,
}: AskProps & { move: "archive" | "delete" }) {
  const gone = move === "delete";
  const { pending, run } = useMove(
    project,
    move,
    projectsPath(gone ? "archived" : "active"),
  );
  const w = m[move];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader
          dangerIcon={gone ? Trash2 : undefined}
          closeLabel={messages.states.close}
        >
          <DialogTitle>{fill(w.ask, { name: project.name })}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>{w.askText}</DialogDescription>
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{m.form.cancel}</Button>
          </DialogClose>
          <Button
            variant={gone ? "danger" : "primary"}
            disabled={pending}
            onClick={() => run(() => onOpenChange(false))}
          >
            {pending ? w.submitting : gone ? m.deleteProject : m.archiveProject}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** The last section of a project's page: Archive, or Delete once it is archived. */
export function MoveSection({
  move,
  project,
}: {
  move: "archive" | "delete";
  project: Moved;
}) {
  const [asking, setAsking] = useState(false);
  const { askFirst, stay } = useLeaving();
  const w = m[move];
  const gone = move === "delete";
  return (
    <FormSection
      card
      aria-labelledby={`${move}-title`}
      title={<span id={`${move}-title`}>{w.title}</span>}
      description={w.body}
    >
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-center">
        <div className="min-w-0 flex-1">
          <Text className="font-medium text-strong">{w.action}</Text>
          <Text tone="muted">{w.actionText}</Text>
        </div>
        <Button
          variant={gone ? "danger-secondary" : "secondary"}
          size="sm"
          onClick={() => askFirst(() => setAsking(true))}
        >
          <Icon icon={gone ? Trash2 : Archive} />
          {gone ? m.deleteProject : m.archiveProject}
        </Button>
      </div>
      <AskToMove
        move={move}
        project={project}
        open={asking}
        onOpenChange={(open) => {
          setAsking(open);
          if (!open) stay();
        }}
      />
    </FormSection>
  );
}

/** Says that a project is archived and read only, with the way to restore it. */
export function ArchivedAlert({
  project,
  archivedAt,
  canRestore,
}: {
  project: Moved;
  archivedAt: string;
  canRestore: boolean;
}) {
  const { pending, run } = useMove(project, "restore");
  return (
    <Alert
      role="status"
      title={m.restore.title}
      actions={
        canRestore ? (
          <Button size="sm" disabled={pending} onClick={() => run()}>
            <Icon icon={ArchiveRestore} />
            {pending ? m.restore.submitting : m.restoreProject}
          </Button>
        ) : undefined
      }
    >
      {fill(m.restore.body, { date: formatDate(archivedAt) })}
    </Alert>
  );
}
