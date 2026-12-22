import { getToken, type useClerk } from "@clerk/nextjs";

/** Clerk in the browser, once getToken() has waited for it. */
const clerkNow = () =>
  (window as { Clerk?: ReturnType<typeof useClerk> }).Clerk;

/** A token with less than this left may end before the backend has used it. */
const ENOUGH = 20;

/**
 * How long a person waits for Clerk, in milliseconds. Without a connection,
 * Clerk itself tries again for minutes, and the page would say only that it
 * is saving.
 */
const PATIENCE = 10_000;

/** Whether a request sent now carries a session that the backend accepts. */
export type Freshness = "fresh" | "signedOut" | "unreachable";

/**
 * Makes sure that the session cookie holds a token with time left. Clerk
 * replaces a token each minute, but not while a computer sleeps or a tab is in
 * the background, and its server repairs an ended one only as a page loads.
 */
export async function freshSession(): Promise<Freshness> {
  if (endOf(cookie()) - Date.now() / 1000 >= ENOUGH) return "fresh";
  let timer: number | undefined;
  const waited = new Promise<Freshness>((resolve) => {
    timer = window.setTimeout(() => resolve("unreachable"), PATIENCE);
  });
  return Promise.race([renewed(), waited]).finally(() =>
    window.clearTimeout(timer),
  );
}

async function renewed(): Promise<Freshness> {
  try {
    const token =
      (await getToken({ skipCache: true })) ?? (await signedInElsewhere());
    if (token === null) return "signedOut";
    // Compared with each other, not with the clock, which may be wrong. Clerk
    // writes no cookie from a window that another one has taken over from.
    return endOf(cookie()) >= endOf(token) ? "fresh" : "unreachable";
  } catch {
    return clerkNow()?.loaded && !clerkNow()?.session
      ? "signedOut"
      : "unreachable";
  }
}

/** The token of a person who signed in again in another tab, which Clerk does not tell this one. */
async function signedInElsewhere(): Promise<string | null> {
  const clerk = clerkNow();
  const client = await clerk?.client?.reload();
  if (!clerk || !client?.lastActiveSessionId) return null;
  await clerk.setActive({ session: client.lastActiveSessionId });
  return getToken({ skipCache: true });
}

function cookie(): string {
  return /(?:^|; )__session=([^;]*)/.exec(document.cookie)?.[1] ?? "";
}

/** When a session token ends, in seconds, or 0 for no token. */
function endOf(token: string): number {
  const claims = token.split(".")[1];
  if (!claims) return 0;
  const json = atob(claims.replaceAll("-", "+").replaceAll("_", "/"));
  return (JSON.parse(json) as { exp: number }).exp;
}
