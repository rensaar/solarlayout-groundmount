import { expect, it } from "vitest";
import type { SiteShape, VoltageToCheck } from "../site-map";
import { voltageProblem } from "./voltage-problem";

const words = {
  voltageAssumed: { title: "assumed", body: "{voltage}" },
  voltageNotKnown: { title: "not known", body: "" },
  voltageAboveTable: { title: "above", body: "" },
};
const line = (
  voltageToCheck?: VoltageToCheck,
  assumedVoltage?: number,
): SiteShape => ({
  id: "1",
  name: "1",
  use: "obstacle",
  geometry: { type: "Point", coordinates: [77.6, 15.2] },
  voltageToCheck,
  assumedVoltage,
});
const said = (...lines: SiteShape[]) => voltageProblem(lines, words)?.title;

it("says the API's reason to check a voltage, when the lines share 1", () => {
  expect(said(line("not-known"), line("not-known"))).toBe("not known");
  expect(said(line("above-table"))).toBe("above");
  expect(said(line("not-known"), line("above-table"))).toBeUndefined();
  expect(said(line())).toBeUndefined();
});

it("names the voltage that the API assumes for them all", () => {
  expect(voltageProblem([line("not-known", 132)], words)?.body).toBe("132 kV");
  expect(said(line("not-known", 132), line("not-known"))).toBeUndefined();
});
