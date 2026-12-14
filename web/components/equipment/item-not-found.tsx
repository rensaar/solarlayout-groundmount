"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShellBody, Button, EmptyState } from "@rensaar/ui";
import { SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";
import { kindPath } from "@/lib/routes";
import { kindSchema } from "@/lib/validation/equipment";

const e = messages.equipment;

/**
 * An item no catalog the caller reads has: another organisation's item is
 * not found either, as the API answers 404. A not-found page gets no
 * params, so the kind comes from the address.
 */
export function ItemNotFound() {
  const parsed = kindSchema.safeParse(useParams<{ kind: string }>().kind);
  const kind = parsed.success ? parsed.data : "pv-modules";
  const k = e.kinds[kind];
  return (
    <>
      <PageHeader title={k.one} />
      <AppShellBody className="grid content-start gap-4">
        <EmptyState
          icon={SearchX}
          title={k.notFound}
          description={k.notFoundDetail}
          titleLevel={2}
          action={
            <Button asChild>
              <Link href={kindPath(kind)}>{k.back}</Link>
            </Button>
          }
        />
      </AppShellBody>
    </>
  );
}
