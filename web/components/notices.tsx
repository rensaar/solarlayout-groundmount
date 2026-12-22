"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { Toast } from "@rensaar/ui";
import { messages } from "@/lib/messages";

/** What just happened, and to what: "Project archived", "Bhadla Phase 2". */
export interface Notice {
  title: string;
  text: string;
}

const Notify = createContext<(notice: Notice) => void>(() => {});

/** Confirms what the person just did, in a toast that a change of page keeps. */
export const useNotify = () => use(Notify);

export function Notices({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Notice & { count: number }>();
  const [open, setOpen] = useState(false);
  const notify = useMemo(
    () => (notice: Notice) => {
      setShown((last) => ({ ...notice, count: (last?.count ?? 0) + 1 }));
      setOpen(true);
    },
    [],
  );
  return (
    <Notify value={notify}>
      {children}
      {shown ? (
        // A new toast for each notice, so that each is read out and timed.
        <Toast
          key={shown.count}
          tone="success"
          open={open}
          onOpenChange={setOpen}
          description={shown.text}
          dismissLabel={messages.states.close}
        >
          {shown.title}
        </Toast>
      ) : null}
    </Notify>
  );
}
