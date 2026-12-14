import Link from "next/link";
import { Container, Nav, NavBrand, SkipLink, ThemeSwitch } from "@rensaar/ui";
import { messages } from "@/lib/messages";

// Public pages: the top Nav and a footer, never the App shell (the design
// system keeps the 2 apart). The signed-in app gets its own route group with
// the App shell when sign-in arrives.
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <SkipLink>{messages.nav.skipToContent}</SkipLink>
      <header>
        <Container>
          <Nav className="px-0">
            <NavBrand name={messages.app.name} asChild>
              <Link href="/" />
            </NavBrand>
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
