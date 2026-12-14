// The equipment catalog, as the backend reports it
// (contracts/equipment-catalog.yaml). Types only: the backend reads the
// PVsyst files and holds every rule an item follows (web/CLAUDE.md).

/** The 2 kinds of equipment, by the path segment the API and the app share. */
export const EQUIPMENT_KINDS = ["pv-modules", "inverters"] as const;
export type EquipmentKind = (typeof EQUIPMENT_KINDS)[number];

/** The global catalog, kept by platform staff, or the caller's organisation's. */
export type Catalog = "tenant" | "global";

/** A value in an SI unit, as the API speaks it. */
export interface Quantity<U extends string> {
  value: number;
  unit: U;
}

/** The PVsyst file a revision was read from. */
export interface SourceFile {
  name: string;
  sizeBytes: number;
  sha256: string;
}

export interface RevisionSummary {
  number: number;
  createdAt: string;
  file: SourceFile;
}

export interface PvModuleSpec {
  manufacturer: string;
  model: string;
  technology: string;
  cellsInSeries: number;
  cellsInParallel: number;
  bifaciality?: number;
  nominalPower: Quantity<"W">;
  shortCircuitCurrent: Quantity<"A">;
  openCircuitVoltage: Quantity<"V">;
  maxPowerCurrent: Quantity<"A">;
  maxPowerVoltage: Quantity<"V">;
  shortCircuitCurrentCoefficient: Quantity<"A/K">;
  openCircuitVoltageCoefficient?: Quantity<"V/K">;
  maxPowerCoefficient: Quantity<"1/K">;
  maxSystemVoltage?: Quantity<"V">;
  width: Quantity<"m">;
  length: Quantity<"m">;
  weight?: Quantity<"kg">;
  /** A fraction: 0.2264 is 22.64%. */
  efficiency: number;
}

export interface InverterSpec {
  manufacturer: string;
  model: string;
  nominalAcPower: Quantity<"W">;
  maxAcPower: Quantity<"W">;
  nominalAcVoltage: Quantity<"V">;
  phases: 1 | 3;
  minMppVoltage: Quantity<"V">;
  maxMppVoltage: Quantity<"V">;
  maxDcVoltage: Quantity<"V">;
  mpptCount: number;
  inputCount?: number;
  maxEfficiency: number;
  euroEfficiency?: number;
  transformer: "none" | "high-frequency" | "low-frequency";
}

export interface Revision<S> extends RevisionSummary {
  spec: S;
}

/**
 * A PV module or inverter: its revisions, 1 for each file imported, and the
 * latest of them. A design pins a revision, so an archived item keeps them.
 */
export interface EquipmentItem<S> {
  id: string;
  catalog: Catalog;
  /** The global item a tenant item was copied from. */
  copiedFrom?: string;
  /** Set once archived: the item takes no revision and is not copied. */
  archivedAt?: string;
  latest: Revision<S>;
  revisions: RevisionSummary[];
  /** The version the backend's ETag names; a change sends it back. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type PvModule = EquipmentItem<PvModuleSpec>;
export type Inverter = EquipmentItem<InverterSpec>;

/** The spec of each kind. */
export interface SpecOf {
  "pv-modules": PvModuleSpec;
  inverters: InverterSpec;
}

/** 1 page of items in use, newest first, and the cursor of the next one. */
export interface ItemPage<S> {
  items: EquipmentItem<S>[];
  nextCursor?: string;
}

/** Where to send a file: a PUT to the URL with these headers, until it expires. */
export interface Upload {
  key: string;
  url: string;
  headers: Record<string, string>;
  expiresAt: string;
}
