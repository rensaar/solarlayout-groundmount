"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";
import { kindSchema } from "@/lib/validation/equipment";

const e = messages.equipment;

function Title() {
  const kind = kindSchema.safeParse(useParams<{ kind: string }>().kind);
  return (
    <PageHeader
      title={kind.success ? e.kinds[kind.data].title : e.catalogs.label}
    />
  );
}

/** A loading frame's header, titled with the kind the address names. */
export function KindHeader() {
  return (
    <Suspense fallback={<PageHeader title={e.catalogs.label} />}>
      <Title />
    </Suspense>
  );
}
