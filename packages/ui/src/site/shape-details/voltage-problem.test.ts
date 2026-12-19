import { expect, it } from "vitest";
import type { SiteShape } from "../site-map";
import { voltageProblem } from "./voltage-problem";

const words = {
  voltageNotKnown: { title: "not known", body: "" },
  voltageAboveTable: { title: "above", body: "" },
};
const line = (voltage?: number, voltageToCheck = true): SiteShape => ({
  id: "1",
  name: "1",
  use: "obstacle",
  geometry: { type: "Point", coordinates: [77.6, 15.2] },
  voltage,
  voltageToCheck,
});
const said = (...lines: SiteShape[]) => voltageProblem(lines, words)?.title;

it("says why the API asks to check a voltage, and nothing when it does not", () => {
  expect(said(line())).toBe("not known");
  expect(said(line(1_500))).toBe("above");
  expect(said(line(), line(1_500))).toBeUndefined();
  expect(said(line(undefined, false))).toBeUndefined();
});
