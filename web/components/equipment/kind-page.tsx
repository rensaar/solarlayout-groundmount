"use client";

import { useParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Page, type Crumb } from "@/components/page";
import { messages } from "@/lib/messages";
import { kindSchema } from "@/lib/validation/equipment";

const e = messages.equipment;

interface Props {
  trail?: readonly Crumb[];
  children: ReactNode;
}

function Titled(props: Props) {
  const kind = kindSchema.safeParse(useParams<{ kind: string }>().kind);
  return (
    <Page
      title={kind.success ? e.kinds[kind.data].title : e.catalogs.label}
      {...props}
    />
  );
}

/** A loading frame, titled with the kind the address names. */
export function KindPage(props: Props) {
  return (
    <Suspense fallback={<Page title={e.catalogs.label} {...props} />}>
      <Titled {...props} />
    </Suspense>
  );
}
