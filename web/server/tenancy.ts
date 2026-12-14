import "server-only";
import { auth } from "@clerk/nextjs/server";
import { createApiClient } from "@solarlayout/api-client";
import * as queries from "@/application/me/queries";
import { apiMeReader } from "@/infrastructure/api-me-reader";
import { apiBaseUrl } from "./api";

// The composition root for the tenancy context. The backend checks the
// session token on every request (ADR 027); this side only forwards it.

/** The signed-in caller, read at request time with their session token. */
export async function getMe() {
  const { getToken } = await auth();
  const sessionToken = await getToken();
  if (!sessionToken)
    throw new Error(
      "No session token: the proxy lets no signed-out request reach /account",
    );
  return queries.me(
    apiMeReader(createApiClient({ baseUrl: apiBaseUrl(), sessionToken })),
  );
}
