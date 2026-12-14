import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AppShellBody,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Heading,
  Text,
} from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";
import { getMe } from "@/server/tenancy";
import { AccountDetailsSkeleton } from "./skeleton";

const m = messages.account;

export const metadata: Metadata = { title: m.title };

// The static frame prerenders; the caller's details stream in at request
// time, read from GET /v1/me with their session token.
export default function AccountPage() {
  return (
    <>
      <PageHeader title={m.title} />
      <AppShellBody className="grid max-w-tablet content-start gap-6">
        <Text tone="muted">{m.lead}</Text>
        <Suspense fallback={<AccountDetailsSkeleton />}>
          <AccountDetails />
        </Suspense>
      </AppShellBody>
    </>
  );
}

async function AccountDetails() {
  const me = await getMe();
  return (
    <>
      <Details
        title={m.you}
        rows={[
          [m.name, me.user.name ?? m.noName],
          [m.email, me.user.email],
          [m.userId, <code key="id">{me.user.id}</code>],
        ]}
      />
      <Details
        title={m.organisation}
        rows={[
          [m.name, me.tenant.name],
          [m.organisationId, <code key="id">{me.tenant.id}</code>],
          [m.role, m.roles[me.role]],
        ]}
      />
    </>
  );
}

function Details({
  title,
  rows,
}: {
  title: string;
  rows: [string, React.ReactNode][];
}) {
  return (
    <section aria-label={title} className="grid gap-3">
      <Heading level={2} size={5}>
        {title}
      </Heading>
      <DescriptionList>
        {rows.map(([label, value]) => (
          <DescriptionItem key={label}>
            <DescriptionTerm>{label}</DescriptionTerm>
            <DescriptionDetails>{value}</DescriptionDetails>
          </DescriptionItem>
        ))}
      </DescriptionList>
    </section>
  );
}
