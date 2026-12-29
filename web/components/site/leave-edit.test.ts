import { expect, it, vi } from "vitest";
import type { SiteImport } from "@/domain/site";
import { leaveEdit } from "./leave-edit";

const draft = (endsWhenLeft: boolean) => ({ endsWhenLeft }) as SiteImport;
const refused = async () => ({ ok: false, message: "" }) as const;

it.each([
  ["discards a draft without a change", true, false, 1],
  ["keeps a draft with a change", false, false, 0],
  ["keeps a draft whose last change did not come through", true, true, 0],
])("%s, and goes back", async (_, endsWhenLeft, missed, discards) => {
  const discard = vi.fn(refused);
  const goBack = vi.fn();
  await leaveEdit(discard, goBack)(4, draft(endsWhenLeft), missed);
  expect(discard.mock.calls).toEqual(discards ? [[4]] : []);
  expect(goBack).toHaveBeenCalledOnce();
});
