import type { Metadata, Viewport } from "next";
import { ThemeProvider, ThemeScript } from "@rensaar/ui";
import { color } from "@rensaar/tokens";
import { messages } from "@/lib/messages";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: `%s · ${messages.app.name}`,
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

// As in the reference app and the library README's "Theming" section:
// ThemeScript sets data-theme before the first paint (no flash), and
// ThemeProvider keeps it in sync for useTheme().
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
