import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import { Button, NavLinks } from "@rensaar/ui";
import { messages } from "@/lib/messages";

const m = messages.nav;

// Typed routes name an optional catch-all route only with a slug after it
// ("/sign-in/…"), so the bare paths go as URL objects.
const SIGN_IN = { pathname: "/sign-in" };
const SIGN_UP = { pathname: "/sign-up" };

function Links() {
  return (
    <NavLinks>
      <Show
        when="signed-in"
        fallback={
          <>
            <Button asChild variant="ghost">
              <Link href={SIGN_IN}>{m.signIn}</Link>
            </Button>
            <Button asChild variant="primary">
              <Link href={SIGN_UP}>{m.signUp}</Link>
            </Button>
          </>
        }
      >
        <Button asChild variant="primary">
          <Link href="/account">{m.account}</Link>
        </Button>
      </Show>
    </NavLinks>
  );
}

/**
 * The public Nav's way in: sign in or create an account, or, once signed in,
 * the account page. Whether someone is signed in is request data, so it
 * streams in behind Suspense and the rest of the page stays prerendered.
 */
export function AccountLinks() {
  return (
    <Suspense fallback={<NavLinks />}>
      <Links />
    </Suspense>
  );
}
