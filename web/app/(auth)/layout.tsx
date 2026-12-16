import Link from "next/link";
import { AuthShell, Logo, SkipLink } from "@rensaar/ui";
import { FooterThemeSwitch } from "@/components/footer-theme-switch";
import { messages } from "@/lib/messages";

// Sign-in and sign-up, in the design system's auth shell. Clerk's form
// brings the page's h1 and links to the other page.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SkipLink>{messages.nav.skipToContent}</SkipLink>
      <AuthShell
        logo={
          <Logo name={messages.app.name} size="lg" asChild>
            <Link href="/" />
          </Logo>
        }
        links={<FooterThemeSwitch />}
      >
        <div id="main" tabIndex={-1} className="outline-none">
          {children}
        </div>
      </AuthShell>
    </>
  );
}
