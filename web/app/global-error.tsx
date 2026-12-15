"use client";

// The last line of defence: an error in the root layout itself. It replaces
// the root layout, so it brings its own <html>, stylesheet and theme script.
import { SystemPage, ThemeScript } from "@rensaar/ui";
import { errorMessage, type LoadError } from "@/components/page-error";
import { messages, pageTitle } from "@/lib/messages";
import "./globals.css";

export default function GlobalError(props: LoadError) {
  const s = messages.states;
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <ThemeScript />
        <title>{pageTitle(s.appNotLoaded)}</title>
      </head>
      <body>
        <main>
          <SystemPage
            {...errorMessage(props, s.appNotLoaded, s.appNotLoadedDetail)}
          />
        </main>
      </body>
    </html>
  );
}
