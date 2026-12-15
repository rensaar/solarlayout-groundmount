import type { ReactNode } from "react";
import Link from "next/link";
import { SkipLink, ThemeSwitch } from "@rensaar/ui";
import { SiteLogo, SiteNav } from "@rensaar/ui/marketing";
import { messages } from "@/lib/messages";

/** The theme switch of every page outside the signed-in app. */
export function FooterThemeSwitch() {
  return (
    <ThemeSwitch
      label={messages.theme.label}
      labels={{
        system: messages.theme.system,
        light: messages.theme.light,
        dark: messages.theme.dark,
      }}
    />
  );
}

/**
 * The frame of the public pages: the site bar and a footer with the theme
 * switch, never the App shell (the design system keeps the 2 apart).
 */
export function PublicFrame({
  links,
  action,
  children,
}: {
  /** The bar's link, as a SiteNavLink. */
  links: ReactNode;
  /** The bar's 1 button. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink>{messages.nav.skipToContent}</SkipLink>
      <SiteNav
        variant="minimal"
        navLabel={messages.nav.main}
        brand={
          <SiteLogo name={messages.app.name} asChild>
            <Link href="/" />
          </SiteLogo>
        }
        action={action}
      >
        {links}
      </SiteNav>
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col outline-none"
      >
        {children}
      </main>
      <footer className="border-t border-default px-margin-mobile tablet:px-margin-tablet desktop:px-margin-desktop">
        <div className="mx-auto flex max-w-marketing justify-end py-6">
          <FooterThemeSwitch />
        </div>
      </footer>
    </div>
  );
}
