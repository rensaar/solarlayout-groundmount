import { expect, it } from "vitest";
import { isChanged, NO_TEXT, withSection } from "./sections";

it("compares a capacity as a figure, and counts text that is none as a change", () => {
  const capacity = (text: string) => ({
    ...NO_TEXT,
    capacityAc: text,
  });
  const saved = capacity("1234.5");
  expect(isChanged("contract", capacity("1,234.50"), saved)).toBe(false);
  expect(isChanged("contract", capacity("fifty"), saved)).toBe(true);
  expect(isChanged("contract", capacity(""), saved)).toBe(true);
  expect(isChanged("contract", capacity("0"), capacity(""))).toBe(true);
});

it("takes 1 section as saved, and keeps what is typed in the other", () => {
  const typed = { ...NO_TEXT, name: "Bhadla 3", capacityAc: "75" };
  const saved = { ...NO_TEXT, name: "Bhadla 2", capacityAc: "50" };
  expect(withSection("details", typed, saved)).toEqual({
    ...NO_TEXT,
    name: "Bhadla 2",
    capacityAc: "75",
  });
});
