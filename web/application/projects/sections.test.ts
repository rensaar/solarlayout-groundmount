import { expect, it } from "vitest";
import { isChanged, NO_TEXT } from "./sections";

it("compares a capacity as a figure, and counts text that is none as a change", () => {
  const capacity = (text: string) => ({
    ...NO_TEXT,
    contractedCapacityAc: text,
  });
  const saved = capacity("1234.5");
  expect(isChanged("contract", capacity("1,234.50"), saved)).toBe(false);
  expect(isChanged("contract", capacity("fifty"), saved)).toBe(true);
  expect(isChanged("contract", capacity(""), saved)).toBe(true);
  expect(isChanged("contract", capacity("0"), capacity(""))).toBe(true);
});
