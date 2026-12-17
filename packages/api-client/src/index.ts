import createClient from "openapi-fetch";
import type { paths as EquipmentCatalogPaths } from "./generated/equipment-catalog";
import type { paths as ProjectPaths } from "./generated/project";
import type { paths as SitePaths } from "./generated/site";
import type { paths as SystemPaths } from "./generated/system";
import type { paths as TenancyPaths } from "./generated/tenancy";

export type { components as EquipmentCatalogComponents } from "./generated/equipment-catalog";
export type { components as ProjectComponents } from "./generated/project";
export type { components as SiteComponents } from "./generated/site";
export type { components as SystemComponents } from "./generated/system";
export type { components as TenancyComponents } from "./generated/tenancy";

/** Where the API is, and how to reach it. */
export interface ApiClientOptions {
  /** The API's origin, such as http://localhost:8080. */
  baseUrl: string;
  /**
   * The caller's Clerk session token, sent as a bearer token. Leave it out
   * for public endpoints such as the build info.
   */
  sessionToken?: string;
  /** A fetch to use instead of the global one, as tests and Next.js need. */
  fetch?: typeof globalThis.fetch;
}

/**
 * 1 typed client per context contract. Paths, parameters and bodies are
 * checked against the contracts at compile time; this package holds no
 * hand-written request code.
 */
export function createApiClient({
  sessionToken,
  ...options
}: ApiClientOptions) {
  const clientOptions = sessionToken
    ? { ...options, headers: { Authorization: `Bearer ${sessionToken}` } }
    : options;
  return {
    equipmentCatalog: createClient<EquipmentCatalogPaths>(clientOptions),
    project: createClient<ProjectPaths>(clientOptions),
    site: createClient<SitePaths>(clientOptions),
    system: createClient<SystemPaths>(clientOptions),
    tenancy: createClient<TenancyPaths>(clientOptions),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
