// The public landing page is a placeholder mock. It is never a source of
// requirements. Requirements come only from docs/domain/, the ADRs, the
// architecture and GitHub issues.

import Link from "next/link";
import { Button, SkipLink } from "@rensaar/ui";
import {
  SiteFooter,
  SiteFooterColumn,
  SiteFooterLink,
  SiteLogo,
  SiteNav,
  SiteNavLink,
} from "@rensaar/ui/marketing";
import { FooterThemeSwitch } from "@/components/footer-theme-switch";
import { ForVisitor } from "@/components/landing/visitor";
import { COMPANY_LEGAL_NAME } from "@/lib/company";
import { messages } from "@/lib/messages";

const m = messages.home;

// Typed routes name an optional catch-all route only with a slug after it
// ("/sign-in/…"), so the bare paths go as URL objects.
const SIGN_IN = { pathname: "/sign-in" };
const SIGN_UP = { pathname: "/sign-up" };

const logo = (
  <SiteLogo name={messages.app.name} asChild>
    <Link href="/" />
  </SiteLogo>
);

/**
 * The site bar. Signed out: Sign in beside Create account. Signed in: the
 * dashboard alone, with no sign-in link, so the phone menu ends at the pages.
 */
function siteBar(signedIn: boolean) {
  return (
    <SiteNav
      navLabel={messages.nav.main}
      menuLabel={messages.nav.menu}
      closeLabel={messages.nav.closeMenu}
      brand={logo}
      signIn={
        signedIn ? undefined : (
          <SiteNavLink asChild>
            <Link href={SIGN_IN}>{messages.nav.signIn}</Link>
          </SiteNavLink>
        )
      }
      action={
        <Button asChild variant="primary" size="sm">
          {signedIn ? (
            <Link href="/projects">{messages.nav.dashboard}</Link>
          ) : (
            <Link href={SIGN_UP}>{messages.nav.signUp}</Link>
          )}
        </Button>
      }
    >
      <SiteNavLink href="/#workflow">{m.sections.workflow}</SiteNavLink>
      <SiteNavLink href="/#pricing">{m.sections.pricing}</SiteNavLink>
    </SiteNav>
  );
}

// The frame of every public page: the full site bar and footer of the
// design system's LandingPage card. Signed in, the way in is the dashboard alone.
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-default">
      <SkipLink>{messages.nav.skipToContent}</SkipLink>
      <ForVisitor signedIn={siteBar(true)} signedOut={siteBar(false)} />
      <main id="main" tabIndex={-1} className="flex-1 outline-hidden">
        {children}
      </main>
      <SiteFooter
        brand={logo}
        description={m.footer.description}
        legal={m.footer.legal.replace("{company}", COMPANY_LEGAL_NAME)}
        legalLinks={<FooterThemeSwitch />}
      >
        <SiteFooterColumn title={m.footer.product}>
          <SiteFooterLink href="/#workflow">
            {m.sections.workflow}
          </SiteFooterLink>
          <SiteFooterLink href="/#pricing">{m.sections.pricing}</SiteFooterLink>
        </SiteFooterColumn>
        <SiteFooterColumn title={m.footer.account}>
          <ForVisitor
            signedIn={
              <SiteFooterLink asChild>
                <Link href="/projects">{messages.nav.dashboard}</Link>
              </SiteFooterLink>
            }
            signedOut={
              <>
                <SiteFooterLink asChild>
                  <Link href={SIGN_IN}>{messages.nav.signIn}</Link>
                </SiteFooterLink>
                <SiteFooterLink asChild>
                  <Link href={SIGN_UP}>{messages.nav.signUp}</Link>
                </SiteFooterLink>
              </>
            }
          />
        </SiteFooterColumn>
      </SiteFooter>
    </div>
  );
}
