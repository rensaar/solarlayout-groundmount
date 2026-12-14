import { formatFileSize } from "@rensaar/ui";
import { describe, expect, it } from "vitest";
import type { InverterSpec, PvModuleSpec } from "@/domain/equipment";
import en from "@/messages/en.json";
import { fill } from "@/application/projects/view";
import {
  fieldMessage,
  formatPower,
  inverterRows,
  outcomeMessage,
  pvModuleRows,
  ratingOf,
} from "./view";

const w = en.equipment;
const u = w.units;
const l = w.spec.pvModule;

// The values a PVsyst file gives, in SI, as the API sends them.
const heliene: PvModuleSpec = {
  manufacturer: "Heliene",
  model: "144HC M10 SL Bifacial 585",
  technology: "mtSiMono",
  cellsInSeries: 72,
  cellsInParallel: 2,
  bifaciality: 0.7,
  nominalPower: { value: 585, unit: "W" },
  shortCircuitCurrent: { value: 14.14, unit: "A" },
  openCircuitVoltage: { value: 51.95, unit: "V" },
  maxPowerCurrent: { value: 13.37, unit: "A" },
  maxPowerVoltage: { value: 43.76, unit: "V" },
  shortCircuitCurrentCoefficient: { value: 0.00594, unit: "A/K" },
  maxPowerCoefficient: { value: -0.0035, unit: "1/K" },
  width: { value: 1.134, unit: "m" },
  length: { value: 2.279, unit: "m" },
  efficiency: 0.2264,
};

const inverter: InverterSpec = {
  manufacturer: "CPS",
  model: "SCH350KTL-DO/US-800",
  nominalAcPower: { value: 350_000, unit: "W" },
  maxAcPower: { value: 350_000, unit: "W" },
  nominalAcVoltage: { value: 800, unit: "V" },
  phases: 3,
  minMppVoltage: { value: 500, unit: "V" },
  maxMppVoltage: { value: 1500, unit: "V" },
  maxDcVoltage: { value: 1500, unit: "V" },
  mpptCount: 15,
  maxEfficiency: 0.991,
  transformer: "none",
};

const valueOf = (rows: { label: string; value: string }[], label: string) =>
  rows.find((r) => r.label === label)?.value;

describe("the spec rows", () => {
  it("show a datasheet's units: mm, mA/°C and %/°C from SI", () => {
    const rows = pvModuleRows(heliene, w);

    expect(valueOf(rows, l.size)).toBe(`2,279 × 1,134 ${u.mm}`);
    expect(valueOf(rows, l.shortCircuitCurrentCoefficient)).toBe(
      `5.94 ${u.mAPerC}`,
    );
    expect(valueOf(rows, l.maxPowerCoefficient)).toBe(`-0.35 ${u.pctPerC}`);
    expect(valueOf(rows, l.efficiency)).toBe("22.64%");
  });

  it("leave out what the file does not give, and name the technology", () => {
    const rows = pvModuleRows(heliene, w);

    expect(valueOf(rows, l.weight)).toBeUndefined();
    expect(valueOf(rows, l.openCircuitVoltageCoefficient)).toBeUndefined();
    expect(valueOf(rows, l.technology)).toBe(w.technologies.mtSiMono);
  });

  it("give an inverter's MPP window as 1 range", () => {
    const rows = inverterRows(inverter, w);

    expect(valueOf(rows, w.spec.inverter.mppVoltage)).toBe(
      `500 ${w.range} 1,500 ${u.V}`,
    );
    expect(valueOf(rows, w.spec.inverter.transformer)).toBe(
      w.transformers.none,
    );
  });
});

describe("a power", () => {
  it("reads in watts below 10 kW and in kilowatts from there", () => {
    expect(formatPower(9_999, u)).toBe(`9,999 ${u.W}`);
    expect(formatPower(10_000, u)).toBe(`10 ${u.kW}`);
    expect(ratingOf("inverters", inverter, u)).toBe(`350 ${u.kW}`);
  });
});

describe("outcomeMessage", () => {
  const denied = "denied on this screen";

  it("names the kind's own file when a file of the other kind arrives", () => {
    const wrong = {
      ok: false,
      reason: "file",
      problem: "equipment-file-wrong-kind",
      values: [],
    } as const;
    expect(outcomeMessage("inverters", wrong, w, denied)).toBe(
      w.kinds.inverters.wrongKind,
    );
    expect(outcomeMessage("pv-modules", wrong, w, denied)).toBe(
      w.kinds["pv-modules"].wrongKind,
    );
  });

  it("lists the PVsyst values a file lacks", () => {
    const message = outcomeMessage(
      "pv-modules",
      {
        ok: false,
        reason: "file",
        problem: "equipment-file-incomplete",
        values: ["PNom", "Voc"],
      },
      w,
      denied,
    );
    expect(message).toBe(fill(w.upload.incomplete, { values: "PNom, Voc" }));
  });

  it("gives the screen's own words when the backend refuses the caller", () => {
    expect(
      outcomeMessage("pv-modules", { ok: false, reason: "denied" }, w, denied),
    ).toBe(denied);
  });
});

describe("fieldMessage", () => {
  it("states the size limit the backend sent", () => {
    const message = fieldMessage(
      [{ field: "sizeBytes", code: "too-large", limit: 262144 }],
      w,
    );
    expect(message).toBe(
      fill(w.upload.tooLarge, { limit: formatFileSize(262144) }),
    );
  });
});
