import "server-only";
import { connection } from "next/server";
import { createApiClient } from "@solarlayout/api-client";
import * as queries from "@/application/build-info/queries";
import { apiBuildInfoReader } from "@/infrastructure/api-build-info-reader";
import { apiBaseUrl } from "./api";

// The composition root for the system context: wires its queries to the API
// client. Pages import from here only. Server-only: no API address or client
// reaches the browser.

function apiClient() {
  return createApiClient({ baseUrl: apiBaseUrl() });
}

/** The running build, read at request time: it changes with each deploy. */
export async function getBuildInfo() {
  await connection();
  return queries.buildInfo(apiBuildInfoReader(apiClient()));
}
