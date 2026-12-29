// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useTicks } from "./use-ticks";

it("keeps what was ticked while another mark was saved", () => {
  const marked = new Set<string>();
  const { result, rerender } = renderHook(() =>
    useTicks((id) => !marked.has(id)),
  );
  act(() => result.current.choose(["pond"]));
  const sent = result.current.selected;
  act(() => result.current.choose([...result.current.selected, "road"]));

  marked.add("pond");
  rerender();
  expect(result.current.selected).toEqual(["road"]);

  act(() => result.current.done(sent));
  // An undo takes the mark back, and not the tick with it.
  marked.delete("pond");
  rerender();
  expect(result.current.selected).toEqual(["road"]);
});
