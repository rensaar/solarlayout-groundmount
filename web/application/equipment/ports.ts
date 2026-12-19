import type {
  Catalog,
  EquipmentItem,
  EquipmentKind,
  ItemPage,
  Revision,
  SpecOf,
  Upload,
} from "@/domain/equipment";

/** A rule the backend found broken, by the field it concerns. */
export interface FieldProblem {
  field: string;
  code:
    | "required"
    | "blank"
    | "too-long"
    | "too-large"
    | "not-positive"
    | "invalid";
  /** The rule's bound: characters for too-long, bytes for too-large. */
  limit?: number;
}

/** Why the backend could read no spec from a file, by its problem code. */
export type FileProblem =
  | "equipment-file-not-found"
  | "equipment-file-wrong-kind"
  | "equipment-file-incomplete"
  | "equipment-file-invalid";

/**
 * How a change to an item ended. The backend decides each of these; anything
 * else it answers is an error the page reports.
 */
export type ItemOutcome<S> =
  | { ok: true; item: EquipmentItem<S> }
  /** The file gave no spec; `values` names the PVsyst values concerned. */
  | { ok: false; reason: "file"; problem: FileProblem; values: string[] }
  | { ok: false; reason: "invalid"; problems: FieldProblem[] }
  | { ok: false; reason: "archived" }
  | { ok: false; reason: "stale" }
  | { ok: false; reason: "denied" };

export type UploadOutcome =
  | { ok: true; upload: Upload }
  | { ok: false; reason: "invalid"; problems: FieldProblem[] }
  | { ok: false; reason: "denied" };

/** The file an import names: the key its upload gave, and its name. */
export interface FileRef {
  key: string;
  fileName: string;
}

/**
 * The equipment catalog in the backend, as the caller's session token names
 * them. Changes to the global catalog go to the staff endpoints.
 */
export interface Equipment {
  page<K extends EquipmentKind>(
    kind: K,
    catalog: Catalog,
    cursor?: string,
  ): Promise<ItemPage<SpecOf[K]>>;
  /** The item, or null when neither catalog the caller reads has this ID. */
  find<K extends EquipmentKind>(
    kind: K,
    id: string,
  ): Promise<EquipmentItem<SpecOf[K]> | null>;
  /** 1 revision, or null when the item has none with this number. */
  revision<K extends EquipmentKind>(
    kind: K,
    id: string,
    number: number,
  ): Promise<Revision<SpecOf[K]> | null>;
  /** The most bytes a file may have, in both catalogs. */
  fileLimit(): Promise<number>;
  /** Where to send a file of this name and size, in the catalog's storage. */
  startUpload(
    catalog: Catalog,
    fileName: string,
    sizeBytes: number,
  ): Promise<UploadOutcome>;
  /** Makes an item from an uploaded file, once per idempotency key. */
  importFile<K extends EquipmentKind>(
    kind: K,
    catalog: Catalog,
    file: FileRef,
    idempotencyKey: string,
  ): Promise<ItemOutcome<SpecOf[K]>>;
  /** Adds a revision from an uploaded file, from the version the caller read. */
  revise<K extends EquipmentKind>(
    kind: K,
    catalog: Catalog,
    id: string,
    version: number,
    file: FileRef,
  ): Promise<ItemOutcome<SpecOf[K]>>;
  /** Copies a global item's latest revision into the caller's catalog. */
  copy<K extends EquipmentKind>(
    kind: K,
    source: string,
    idempotencyKey: string,
  ): Promise<ItemOutcome<SpecOf[K]>>;
  /** Archives the item, from the version the caller read. */
  archive<K extends EquipmentKind>(
    kind: K,
    catalog: Catalog,
    id: string,
    version: number,
  ): Promise<ItemOutcome<SpecOf[K]>>;
}
