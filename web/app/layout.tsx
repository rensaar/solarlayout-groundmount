import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ui } from "@clerk/ui";
import { ThemeProvider, ThemeScript } from "@rensaar/ui";
import { color } from "@rensaar/tokens";
import { clerkAppearance, clerkLocalization } from "@/lib/clerk";
import { messages, pageTitle } from "@/lib/messages";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: pageTitle("%s"),
    default: messages.app.title,
  },
  description: messages.app.description,
  applicationName: messages.app.name,
  // Not public yet: keep it out of search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: color.light["color-bg"] },
    { media: "(prefers-color-scheme: dark)", color: color.dark["color-bg"] },
  ],
  colorScheme: "light dark",
};

// When a session ends, Clerk reads the page again, which leads to sign-in and
// loses what was typed. This keeps the page; the next click says what happened
// (lib/send.ts) or leads to sign-in. Clerk's types leave the prop out, so
// check it by hand when Clerk is upgraded (DEVELOPMENT.md, "Browser tests").
const KEEP_PAGE = { __internal_invokeMiddlewareOnAuthStateChange: false };

// As in the reference app and the library README's "Theming" section:
// ThemeScript sets data-theme before the first paint (no flash), and
// ThemeProvider keeps it in sync for useTheme(). ClerkProvider sits inside
// <body>, as Clerk's Next.js guide places it, with Clerk's UI bundled at the
// version in package.json rather than loaded from Clerk's CDN.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Room for the bar, which stays at the top of the window. Without it,
    // Next.js finds the bar of a new page in view, and leaves the page scrolled.
    <html
      lang="en-IN"
      className="scroll-pt-topbar-height"
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body>
        <ClerkProvider
          ui={ui}
          appearance={clerkAppearance}
          localization={clerkLocalization}
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/projects"
          signUpFallbackRedirectUrl="/projects"
          {...KEEP_PAGE}
        >
          <ThemeProvider>{children}</ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
