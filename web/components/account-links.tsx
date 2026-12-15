import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import { Button } from "@rensaar/ui";
import { SiteNavLink } from "@rensaar/ui/marketing";
import { messages } from "@/lib/messages";

const m = messages.nav;

// Typed routes name an optional catch-all route only with a slug after it
// ("/sign-in/…"), so the bare paths go as URL objects.
const SIGN_IN = { pathname: "/sign-in" };
const SIGN_UP = { pathname: "/sign-up" };

// Whether someone is signed in is request data, so both parts of the bar
// stream in behind Suspense and the rest of the page stays prerendered.

/** The site bar's link: sign in, or, once signed in, the account page. */
export function AccountLink() {
  return (
    <Suspense>
      <Show
        when="signed-in"
        fallback={
          <SiteNavLink asChild>
            <Link href={SIGN_IN}>{m.signIn}</Link>
          </SiteNavLink>
        }
      >
        <SiteNavLink asChild>
          <Link href="/account">{m.account}</Link>
        </SiteNavLink>
      </Show>
    </Suspense>
  );
}

/** The site bar's button: create an account, for someone signed out. */
export function SignUpButton() {
  return (
    <Suspense>
      <Show when="signed-out">
        <Button asChild variant="primary" size="sm">
          <Link href={SIGN_UP}>{m.signUp}</Link>
        </Button>
      </Show>
    </Suspense>
  );
}
