"use client";

import type { Route } from "next";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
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
import { messages } from "@/lib/messages";

const l = messages.leave;

/** The question before changes are lost. */
export interface LeaveQuestion {
  title: string;
  text: string;
  /** The button that leaves. */
  action: string;
  /** The button that stays, when it says more than the usual one. Leaving is then an ordinary step, and not a danger. */
  stay?: string;
}

/** What the page has that is not saved, and how it drops it. */
interface Unsaved {
  question: LeaveQuestion;
  drop: () => void;
}

interface LeavingValue {
  hold: (unsaved?: Unsaved) => void;
  /** Whether the person said that what is not saved can go. */
  mayDrop: () => boolean;
  /** Whether the page has something that is not saved. */
  isHeld: () => boolean;
  /** Leaves with `go`. What is not saved is dropped, once the person says so. */
  leave: (go: () => void, question?: LeaveQuestion) => void;
  /**
   * Runs `action`, which leaves the page if it succeeds, once the person
   * says so. What is not saved goes with the page, because the action can be
   * refused.
   */
  askFirst: (action: () => void) => void;
  /** The person stays after all, so what is not saved can no longer go. */
  stay: () => void;
}

const LeavingContext = createContext<LeavingValue>({
  hold: () => {},
  mayDrop: () => false,
  isHeld: () => false,
  leave: (go) => go(),
  askFirst: (action) => action(),
  stay: () => {},
});

export const useLeaving = () => use(LeavingContext);

/**
 * Says that the page has changes that are not saved, while there is a
 * question to ask. An effect, so a page that Next.js keeps while it is hidden
 * holds nobody back.
 */
export function useUnsaved(
  question: LeaveQuestion | undefined,
  onLeave: () => void,
) {
  const { hold, mayDrop } = use(LeavingContext);
  const drop = useEffectEvent(onLeave);
  const { title, text, action, stay } = question ?? {};
  useEffect(() => {
    if (title === undefined || text === undefined || action === undefined)
      return;
    hold({ question: { title, text, action, stay }, drop: () => drop() });
    return () => hold(undefined);
  }, [hold, title, text, action, stay]);
  // As the page hides or goes, after an action that the person agreed to.
  useLayoutEffect(
    () => () => {
      if (mayDrop()) drop();
    },
    [mayDrop],
  );
}

/**
 * Asks before the person leaves a page with changes that are not saved: by a
 * link of the app (Link, below), by Back or Forward, or by an action that
 * opens another page. When the tab closes or the browser reloads, the browser
 * asks in its own words. In a browser that cannot stop Back, Next.js still
 * keeps the page with its text.
 */
export function Leaving({ children }: { children: ReactNode }) {
  const held = useRef<Unsaved>(undefined);
  const agreed = useRef(false);
  const [asked, setAsked] = useState<LeaveQuestion & { go: () => void }>();
  const [open, setOpen] = useState(false);

  const value = useMemo<LeavingValue>(() => {
    function ask(go: () => void, question: LeaveQuestion) {
      setAsked({ ...question, go });
      setOpen(true);
    }
    return {
      hold: (unsaved) => {
        held.current = unsaved;
        if (unsaved !== undefined) agreed.current = false;
      },
      mayDrop: () => agreed.current,
      isHeld: () => held.current !== undefined,
      leave: (go, question) => {
        const unsaved = held.current;
        if (unsaved === undefined) return go();
        ask(() => {
          held.current = undefined;
          unsaved.drop();
          go();
        }, question ?? unsaved.question);
      },
      askFirst: (action) => {
        if (held.current === undefined) action();
        else
          ask(() => {
            agreed.current = true;
            action();
          }, held.current.question);
      },
      stay: () => {
        agreed.current = false;
      },
    };
  }, []);

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (value.isHeld()) e.preventDefault();
    };
    const onNavigate = (e: NavigateEvent) => {
      if (e.navigationType !== "traverse" || !e.cancelable || !value.isHeld())
        return;
      const { key } = e.destination;
      e.preventDefault();
      value.leave(() => void window.navigation.traverseTo(key));
    };
    window.addEventListener("beforeunload", onUnload);
    if ("navigation" in window)
      window.navigation.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      if ("navigation" in window)
        window.navigation.removeEventListener("navigate", onNavigate);
    };
  }, [value]);

  return (
    <LeavingContext value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader closeLabel={messages.states.close}>
            <DialogTitle>{asked?.title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{asked?.text}</DialogDescription>
          </DialogBody>
          <DialogActions>
            <DialogClose asChild>
              <Button>{asked?.stay ?? l.stay}</Button>
            </DialogClose>
            <Button
              variant={asked?.stay === undefined ? "danger" : "primary"}
              onClick={() => {
                setOpen(false);
                asked?.go();
              }}
            >
              {asked?.action}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </LeavingContext>
  );
}

/** Next.js's Link, for every link that a page with a form shows: it asks first. */
export function Link({
  href,
  ...props
}: Omit<ComponentProps<typeof NextLink>, "href" | "onNavigate"> & {
  href: Route;
}) {
  const { isHeld, leave } = useLeaving();
  const router = useRouter();
  return (
    <NextLink
      href={href}
      onNavigate={(e) => {
        if (!isHeld()) return;
        e.preventDefault();
        leave(() => router.push(href));
      }}
      {...props}
    />
  );
}
