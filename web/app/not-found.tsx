import type { Metadata } from "next";
import Link from "next/link";
import { Button, NoResultsArt, SystemPage } from "@rensaar/ui";
import { messages } from "@/lib/messages";

const s = messages.states;

export const metadata: Metadata = { title: s.pageNotFound };

// Any URL that matches no route.
export default function NotFound() {
  return (
    <main>
      <SystemPage
        code={s.notFoundCode}
        art={<NoResultsArt />}
        title={s.pageNotFound}
        actions={
          <Button asChild variant="primary">
            <Link href="/">{s.goHome}</Link>
          </Button>
        }
      >
        {s.pageNotFoundDetail}
      </SystemPage>
    </main>
  );
}
