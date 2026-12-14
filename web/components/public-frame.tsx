import type { ReactNode } from "react";
import Link from "next/link";
import { Container, Nav, NavBrand, SkipLink, ThemeSwitch } from "@rensaar/ui";
import { messages } from "@/lib/messages";

/**
 * The frame of every page outside the signed-in app: the top Nav and a
 * footer with the theme switch, never the App shell (the design system
 * keeps the 2 apart). `links` sits at the right of the Nav.
 */
export function PublicFrame({
  links,
  children,
}: {
  links?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <SkipLink>{messages.nav.skipToContent}</SkipLink>
      <header>
        <Container>
          <Nav className="px-0">
            <NavBrand name={messages.app.name} asChild>
              <Link href="/" />
            </NavBrand>
            {links}
          </Nav>
        </Container>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <footer className="border-t border-divider">
        <Container className="flex justify-end py-6">
          <ThemeSwitch
            label={messages.theme.label}
            labels={{
              system: messages.theme.system,
              light: messages.theme.light,
              dark: messages.theme.dark,
            }}
          />
        </Container>
      </footer>
    </div>
  );
}
