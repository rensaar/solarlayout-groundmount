// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SiteImport } from "@/domain/site";
import { type Change, NOTHING, useChanges } from "./use-changes";

const at = (version: number) => ({ version }) as SiteImport;
const made: Change = async (version) => ({ ok: true, import: at(version + 1) });
const refused: Change = async () => ({ ok: false, message: "stale" });
const lost: Change = async () => undefined;

/** The changes of a draft at version 1. Read again, it is as `now` says. */
const changesOf = (now?: SiteImport) => {
  const reread = async (changed?: SiteImport) => changed ?? now;
  return renderHook(() => useChanges(at(1), reread)).result.current;
};

it("sends a change once the one before it is done, from the version that one made", async () => {
  const { change } = changesOf();
  const second = vi.fn(made);
  await act(async () => {
    const first = change(made);
    const next = change(second);
    expect(second).not.toHaveBeenCalled();
    await Promise.all([first, next]);
  });
  expect(second).toHaveBeenCalledWith(2, at(2));
});

it.each([
  ["was refused", refused],
  ["gave no answer", lost],
])("sends nothing that waited behind a change that %s", async (_, first) => {
  const { result } = renderHook(() => useChanges(at(1), async () => at(5)));
  const save = vi.fn(made);
  const notSent = vi.fn();
  await act(async () => {
    const { change } = result.current;
    const sent = [
      change(first),
      change(made),
      change(save, undefined, notSent),
    ];
    expect(await Promise.all(sent)).toEqual([false, false, false]);
  });
  expect(save).not.toHaveBeenCalled();
  expect(notSent).toHaveBeenCalledWith(at(5));
  expect(result.current.failure).toEqual(
    first === refused ? { ok: false, message: "stale" } : undefined,
  );
});

it("sends what the user does after that, from the draft as it was read again", async () => {
  const { change } = changesOf(at(5));
  const next = vi.fn(made);
  await act(async () => {
    await change(refused);
    await change(next);
  });
  expect(next).toHaveBeenCalledWith(5, at(5));
});

it("holds back what the user does while the draft is read again, and keeps the message", async () => {
  let read: (now: SiteImport) => void = () => undefined;
  const { result } = renderHook(() =>
    useChanges(at(1), () => new Promise((resolve) => (read = resolve))),
  );
  const save = vi.fn(made);
  await act(async () => {
    const first = result.current.change(refused);
    await Promise.resolve();
    await Promise.resolve();
    const next = result.current.change(save);
    read(at(5));
    await Promise.all([first, next]);
  });
  expect(save).not.toHaveBeenCalled();
  expect(result.current.failure).toBeDefined();
});

it("sends a change that goes on in any case, and tells it what did not come through", async () => {
  const { changeAnyway, change } = changesOf(at(5));
  const leave = vi.fn(made);
  await act(async () => {
    await Promise.all([change(refused), changeAnyway(leave)]);
  });
  expect(leave).toHaveBeenCalledWith(5, at(5), true);
});

it("goes on after a change that had nothing to do", async () => {
  const { change } = changesOf(at(5));
  const next = vi.fn(made);
  await act(async () => {
    await Promise.all([change(async () => NOTHING), change(next)]);
  });
  expect(next).toHaveBeenCalledWith(1, at(1));
});

it("sends nothing after the change that ended the draft", async () => {
  const { change } = changesOf();
  const after = vi.fn(made);
  await act(async () => {
    const save = change(async () => ({ ok: true, left: true }));
    await Promise.all([save, change(after)]);
  });
  expect(after).not.toHaveBeenCalled();
});
