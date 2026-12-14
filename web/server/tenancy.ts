import "server-only";
import * as queries from "@/application/me/queries";
import { apiMeReader } from "@/infrastructure/api-me-reader";
import { signedInClient } from "./session";

// The composition root for the tenancy context.

/** The signed-in caller, read at request time with their session token. */
export async function getMe() {
  return queries.me(apiMeReader(await signedInClient()));
}
