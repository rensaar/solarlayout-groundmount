import "server-only";
import { connection } from "next/server";
import { createApiClient } from "@solarlayout/api-client";
import * as queries from "@/application/build-info/queries";
import { apiBuildInfoReader } from "@/infrastructure/api-build-info-reader";

// The composition root for the system context: wires its queries to the API
// client. Pages import from here only. Server-only: no API address or client
// reaches the browser.

function apiClient() {
  const baseUrl = process.env.API_BASE_URL;
  if (!baseUrl)
    throw new Error("API_BASE_URL is not set (DEVELOPMENT.md, .env)");
  return createApiClient({ baseUrl });
}

/** The running build, read at request time: it changes with each deploy. */
export async function getBuildInfo() {
  await connection();
  return queries.buildInfo(apiBuildInfoReader(apiClient()));
}
