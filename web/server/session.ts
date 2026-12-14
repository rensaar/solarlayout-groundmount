import "server-only";
import { auth } from "@clerk/nextjs/server";
import { createApiClient } from "@solarlayout/api-client";
import { apiBaseUrl } from "./api";

/**
 * The API client for the signed-in caller, with their session token read at
 * request time and never kept. The backend checks it on every request
 * (ADR 027); this side only forwards it.
 */
export async function signedInClient() {
  const { getToken } = await auth();
  const sessionToken = await getToken();
  if (!sessionToken)
    throw new Error(
      "No session token: the proxy lets no signed-out request reach the app",
    );
  return createApiClient({ baseUrl: apiBaseUrl(), sessionToken });
}
