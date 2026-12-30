// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Review } from "@/application/site/view";
import {
  discardImport,
  redoChange,
  undoChange,
} from "@/components/site/actions";
import type { SiteImport } from "@/domain/site";
import { useDraft } from "./use-draft";

vi.mock("@/components/site/actions", () => ({
  discardImport: vi.fn(),
  redoChange: vi.fn(),
  undoChange: vi.fn(),
}));

let now: SiteImport;
vi.mock("./use-review", () => ({
  useReview: () => ({
    draft: now,
    reread: async (changed?: SiteImport) => (now = changed ?? now),
  }),
}));

const at = (version: number, canUndo: boolean, canRedo: boolean) =>
  ({ id: "simp_1", version, canUndo, canRedo }) as SiteImport;
const draft = () => renderHook(() => useDraft("prj_1", {} as Review)).result;
const refused = async () => ({ ok: false as const, message: "stale" });

beforeEach(() => {
  vi.resetAllMocks();
  now = at(1, true, false);
});

it("undoes the 1 change there is once, however quick the second click", async () => {
  vi.mocked(undoChange).mockResolvedValue({
    ok: true,
    import: at(2, false, true),
  });
  vi.mocked(redoChange).mockResolvedValue({
    ok: true,
    import: at(3, true, false),
  });
  const { current } = draft();
  await act(async () => {
    current.undo();
    current.undo();
    current.redo();
    current.redo();
  });
  const change = { projectId: "prj_1", importId: "simp_1" };
  expect(vi.mocked(undoChange).mock.calls).toEqual([
    [{ ...change, version: 1 }],
  ]);
  expect(vi.mocked(redoChange).mock.calls).toEqual([
    [{ ...change, version: 2 }],
  ]);
});

it("can save again after a refusal, and not while a save is on its way", async () => {
  const result = draft();
  let answer: () => void = () => undefined;
  await act(async () =>
    result.current.save(async () => {
      await new Promise<void>((resolve) => (answer = resolve));
      return refused();
    }),
  );
  expect(result.current.saving).toBe(true);
  await act(async () => answer());
  expect(result.current.saving).toBe(false);
});

it("discards behind a change that did not come through, and closes its question", async () => {
  vi.mocked(discardImport).mockImplementation(refused);
  const result = draft();
  await act(async () => result.current.askToDiscard());
  expect(result.current.discard.open).toBe(true);
  await act(async () => {
    void result.current.changes.change(refused);
    result.current.discard.onDiscard();
  });
  expect(discardImport).toHaveBeenCalledOnce();
  expect(result.current.discard.open).toBe(false);
});
