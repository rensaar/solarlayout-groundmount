import type { Metadata } from "next";
import Link from "next/link";
import { Button, Container, EmptyState } from "@rensaar/ui";
import { Compass } from "lucide-react";
import { messages } from "@/lib/messages";

const s = messages.states;

export const metadata: Metadata = { title: s.pageNotFound };

// Any URL that matches no route.
export default function NotFound() {
  return (
    <Container className="py-8">
      <main>
        <EmptyState
          icon={Compass}
          titleLevel={1}
          title={s.pageNotFound}
          description={s.pageNotFoundDetail}
          action={
            <Button asChild variant="primary">
              <Link href="/">{s.goHome}</Link>
            </Button>
          }
        />
      </main>
    </Container>
  );
}
