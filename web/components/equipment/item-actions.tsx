"use client";

import { useActionState, useRef, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Icon,
} from "@rensaar/ui";
import { Archive, Copy, FileUp } from "lucide-react";
import {
  archiveItem,
  copyItem,
  type ItemFormState,
} from "@/app/(app)/equipment/actions";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { FileImport } from "./file-import";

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
}: {
  kind: EquipmentKind;
  source: string;
}) {
  const key = useRef<string | null>(null);
  const [state, action, pending] = useActionState(
    async (previous: ItemFormState, form: FormData) => {
      key.current ??= crypto.randomUUID();
      form.set("idempotencyKey", key.current);
      const next = await copyItem(previous, form);
      if (next.message) key.current = null;
      return next;
    },
    {},
  );
  return (
    <form action={action} className="grid gap-2">
      {state.message ? (
        <Alert tone="error" role="alert">
          {state.message}
        </Alert>
      ) : null}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="source" value={source} />
      <div>
        <Button type="submit" variant="primary" disabled={pending}>
          <Icon icon={Copy} size="button" />
          {pending ? d.copying : d.copy}
        </Button>
      </div>
    </form>
  );
}

/** Adds the next revision from a new file, in a dialog. */
export function ReplaceFile({
  kind,
  catalog,
  id,
  version,
}: {
  kind: EquipmentKind;
  catalog: Catalog;
  id: string;
  version: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Icon icon={FileUp} size="button" />
          {d.replace}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{d.replaceTitle}</DialogTitle>
        <DialogDescription>{d.replaceText}</DialogDescription>
        <FileImport
          kind={kind}
          catalog={catalog}
          mode={{ kind: "revise", id, version }}
          onDone={() => setOpen(false)}
        />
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
  catalog,
  id,
  version,
}: {
  kind: EquipmentKind;
  catalog: Catalog;
  id: string;
  version: number;
}) {
  const k = e.kinds[kind];
  const [state, action, pending] = useActionState(archiveItem, {});
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Icon icon={Archive} size="button" />
          {k.archive}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{k.archiveTitle}</DialogTitle>
        <DialogDescription>{k.archiveText}</DialogDescription>
        <form action={action} className="grid gap-4">
          {state.message ? (
            <Alert tone="error" role="alert">
              {state.message}
            </Alert>
          ) : null}
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="catalog" value={catalog} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={version} />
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
