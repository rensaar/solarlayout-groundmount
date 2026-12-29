// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SiteImport } from "@/domain/site";
import { type Change, useChanges } from "./use-changes";

const at = (version: number) => ({ version }) as SiteImport;
const made: Change = async (version) => ({ ok: true, import: at(version + 1) });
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
  expect(second).toHaveBeenCalledWith(2, at(2), false);
});

it("reads the draft again when a change gave no answer, and tells the next one", async () => {
  const { change } = changesOf(at(5));
  const settled = vi.fn();
  const next = vi.fn(made);
  await act(async () => {
    const first = change(lost, undefined, settled);
    await Promise.all([first, change(next)]);
  });
  expect(settled).toHaveBeenCalledWith(at(5));
  expect(next).toHaveBeenCalledWith(5, at(5), true);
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
