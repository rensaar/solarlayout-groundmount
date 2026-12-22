"use client";

import {
  createContext,
  use,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "@rensaar/ui";
import type { Refused } from "@/components/projects/actions";

type Refusal = Refused["refusal"];

const Refuse = createContext<(refusal?: Refusal) => void>(() => {});

/** Says why a project did not change, at the top of the page; without a reason, clears it. */
export const useRefuse = () => use(Refuse);

/**
 * The place of that message. What the project is now refused the change, so
 * the page under the message is read again and may be another one: a page to
 * edit becomes the page of an archived project.
 */
export function Refusals({ children }: { children: ReactNode }) {
  const [refusal, setRefusal] = useState<Refusal>();
  // Next.js keeps the page while it is hidden: without this, the message
  // would still be there when the person comes back.
  useLayoutEffect(() => () => setRefusal(undefined), []);
  return (
    <Refuse value={setRefusal}>
      {refusal ? (
        <Alert
          ref={show}
          tone="danger"
          role="alert"
          title={refusal.title}
          className="scroll-my-24"
        >
          {refusal.text}
        </Alert>
      ) : null}
      {children}
    </Refuse>
  );
}

const show = (alert: HTMLElement | null) =>
  alert?.scrollIntoView({ block: "nearest" });
