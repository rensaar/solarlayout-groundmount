"use client";

import { useSyncExternalStore } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rensaar/ui";
import { fill } from "@/application/projects/view";
import { messages } from "@/lib/messages";
import { lastTold, subscribe, tell } from "@/lib/send";

const n = messages.notDone;

/**
 * Says that an action was not sent or gave no answer, and how to go on. A form
 * keeps what was typed. The pages that change a draft of the site show the
 * draft as it is, so that nobody saves a value that it does not have.
 */
export function NotDone({ typed }: { typed: keyof typeof n.typed }) {
  const told = useSyncExternalStore(subscribe, lastTold, () => undefined);
  if (told === undefined) return null;
  return (
    <Dialog open onOpenChange={() => tell(undefined)}>
      <DialogContent size="sm">
        <DialogHeader closeLabel={messages.states.close}>
          <DialogTitle>{n[told].title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>
            {fill(n[told].text, { typed: n.typed[typed] })}
          </DialogDescription>
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{n.stay}</Button>
          </DialogClose>
          {told === "signedOut" ? (
            <Button asChild variant="primary">
              <a
                href="/sign-in"
                target="_blank"
                onClick={() => tell(undefined)}
              >
                {n.signedOut.action}
              </a>
            </Button>
          ) : null}
          {told === "notLoaded" ? (
            <Button variant="primary" onClick={() => window.location.reload()}>
              {n.notLoaded.action}
            </Button>
          ) : null}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
