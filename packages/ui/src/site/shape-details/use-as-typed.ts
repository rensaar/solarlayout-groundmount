"use client";

import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { duration } from "@rensaar/tokens";

const PAUSE = Number.parseFloat(duration["duration-accept"]);

/**
 * The same action, once what is typed in a box is taken. On an iPhone, a tap on
 * a button leaves the focus in the box, so the action would go out first.
 */
export function afterTyping(act: () => void): () => void;
export function afterTyping(
  act: (() => void) | undefined,
): (() => void) | undefined;
export function afterTyping(act: (() => void) | undefined) {
  if (!act) return undefined;
  return () => {
    const box = document.activeElement;
    if (box instanceof HTMLInputElement) box.blur();
    act();
  };
}

export interface AsTyped<T> {
  /** What the draft has. */
  value: T;
  /** The value in what was typed. Undefined when there is none to take yet, such as an empty name. */
  read: (typed: T) => T | undefined;
  /** Takes a new value. The answer says whether the draft has it. */
  onAccept: (value: T) => void | Promise<boolean>;
}

/**
 * A box whose value is used as it is typed: a pause in typing, Enter, leaving
 * the box and closing it all take the value. Each value is taken once. What is
 * typed while an earlier value is on its way stays.
 */
export function useAsTyped<T>(field: AsTyped<T>) {
  const [typed, setTyped] = useState<{ value: T }>();
  const [accepted, setAccepted] = useState(0);
  const latest = useRef(field);
  useLayoutEffect(() => {
    latest.current = field;
  });
  const timer = useRef(0);
  /** What was typed and not taken yet. */
  const waits = useRef<{ value: T }>(undefined);
  const onItsWay = useRef(0);
  const left = useRef(false);

  /** The box follows the draft again, once nothing more is to come. */
  const follow = () => {
    if (waits.current || onItsWay.current > 0) return;
    setTyped((now) =>
      now && !left.current && latest.current.read(now.value) !== now.value
        ? now // "North " may go on.
        : undefined,
    );
  };
  const take = () => {
    window.clearTimeout(timer.current);
    const { value, read, onAccept } = latest.current;
    const next = waits.current && read(waits.current.value);
    if (next === undefined) return;
    waits.current = undefined;
    if (next === value) return;
    onItsWay.current += 1;
    void Promise.resolve(onAccept(next)).then((isTaken) => {
      onItsWay.current -= 1;
      startTransition(() => {
        if (isTaken !== false) setAccepted((n) => n + 1);
        follow();
      });
    });
  };
  // The details may close before the pause is over.
  const last = useRef(take);
  useLayoutEffect(() => {
    last.current = take;
  });
  useEffect(
    () => () => {
      last.current();
    },
    [],
  );

  return {
    /** What the box shows. */
    shown: typed ? typed.value : field.value,
    /** Counts the values taken, for the box's check mark. */
    accepted,
    type(value: T) {
      left.current = false;
      waits.current = { value };
      setTyped({ value });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(take, PAUSE);
    },
    /** What is typed now has no value, such as letters for a number. */
    hold() {
      window.clearTimeout(timer.current);
      waits.current = undefined;
    },
    /** Enter, or the box was left. */
    finish() {
      take();
      left.current = true;
      waits.current = undefined;
      follow();
    },
  };
}
