"use client";

import { useActionState, useRef, useState } from "react";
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
  DialogTrigger,
  Icon,
} from "@rensaar/ui";
import { Archive, Copy, FileUp } from "lucide-react";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { sent } from "@/lib/send";
import type { ItemFormState } from "@/server/equipment-steps";
import { FileImport, type FileActions } from "./file-import";

/** A form's Server Action: the state it answered last, then the form. */
type FormAction = (
  previous: ItemFormState,
  form: FormData,
) => Promise<ItemFormState>;

const e = messages.equipment;
const d = e.detail;

/**
 * Copies a global item into the caller's organisation. The form carries an
 * Idempotency-Key, so a repeated click makes 1 copy; after an error the
 * next try gets a new one.
 */
export function CopyItem({
  kind,
  source,
  actions,
}: {
  kind: EquipmentKind;
  source: string;
  actions: { copy: FormAction };
}) {
  const key = useRef<string | null>(null);
  const [state, action, pending] = useActionState(
    async (previous: ItemFormState, form: FormData) => {
      key.current ??= crypto.randomUUID();
      form.set("idempotencyKey", key.current);
      const next = await sent(actions.copy)(previous, form);
      if (!next) return {};
      if (next.message) key.current = null;
      return next;
    },
    {},
  );
  return (
    <form action={action} className="grid max-w-lead gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="source" value={source} />
      <div>
        <Button type="submit" variant="primary" disabled={pending}>
          <Icon icon={Copy} />
          {pending ? d.copying : d.copy}
        </Button>
      </div>
      {state.message ? (
        <Alert tone="danger" role="alert">
          {state.message}
        </Alert>
      ) : null}
    </form>
  );
}

/** Adds the next revision from a new file, in a dialog. */
export function ReplaceFile({
  kind,
  actions,
  id,
  version,
  limit,
}: {
  kind: EquipmentKind;
  actions: FileActions;
  id: string;
  version: number;
  limit: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Icon icon={FileUp} />
          {d.replace}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader closeLabel={messages.states.close}>
          <DialogTitle>{d.replaceTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>{d.replaceText}</DialogDescription>
          <FileImport
            kind={kind}
            actions={actions}
            mode={{ kind: "revise", id, version }}
            limit={limit}
            onDone={() => setOpen(false)}
          />
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{d.cancel}</Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** Archives the item after a confirmation that says what archiving keeps. */
export function ArchiveItem({
  kind,
  actions,
  id,
  version,
}: {
  kind: EquipmentKind;
  actions: { archive: FormAction };
  id: string;
  version: number;
}) {
  const k = e.kinds[kind];
  const [state, action, pending] = useActionState(
    async (previous: ItemFormState, form: FormData) =>
      (await sent(actions.archive)(previous, form)) ?? {},
    {},
  );
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Icon icon={Archive} />
          {k.archive}
        </Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader dangerIcon={Archive} closeLabel={messages.states.close}>
          <DialogTitle>{k.archiveTitle}</DialogTitle>
        </DialogHeader>
        {/* The form takes no box, so its body and actions stay the dialog's. */}
        <form action={action} className="contents">
          <DialogBody>
            <DialogDescription>{k.archiveText}</DialogDescription>
            {state.message ? (
              <Alert tone="danger" role="alert">
                {state.message}
              </Alert>
            ) : null}
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="version" value={version} />
          </DialogBody>
          <DialogActions>
            <DialogClose asChild>
              <Button>{d.cancel}</Button>
            </DialogClose>
            <Button type="submit" variant="danger" disabled={pending}>
              {pending ? d.archiving : k.archive}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
