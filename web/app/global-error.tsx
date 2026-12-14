"use client";

// The last line of defence: an error in the root layout itself. It replaces
// the root layout, so it brings its own <html>, stylesheet and theme script.
import { Alert, Button, Container, Heading, ThemeScript } from "@rensaar/ui";
import { messages } from "@/lib/messages";
import "./globals.css";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const s = messages.states;
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <ThemeScript />
        <title>{`${s.appNotLoaded} · ${messages.app.name}`}</title>
      </head>
      <body>
        <Container className="grid gap-4 py-8">
          <Heading level={1}>{s.appNotLoaded}</Heading>
          <Alert tone="error">
            {s.appNotLoadedDetail} <code>{error.digest ?? s.noReference}</code>
          </Alert>
          <div>
            <Button variant="primary" onClick={() => retry()}>
              {s.tryAgain}
            </Button>
          </div>
        </Container>
      </body>
    </html>
  );
}
