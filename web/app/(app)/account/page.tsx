import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailsCard } from "@/components/details-card";
import { Page } from "@/components/page";
import { messages } from "@/lib/messages";
import { getMe } from "@/server/tenancy";
import { AccountDetailsSkeleton } from "./skeleton";

const m = messages.account;

export const metadata: Metadata = { title: m.title };

// The static frame prerenders; the caller's details stream in at request
// time, read from GET /v1/me with their session token.
export default function AccountPage() {
  return (
    <Page title={m.title} description={m.lead}>
      <Suspense fallback={<AccountDetailsSkeleton />}>
        <AccountDetails />
      </Suspense>
    </Page>
  );
}

async function AccountDetails() {
  const me = await getMe();
  return (
    <div className="grid max-w-prose gap-6">
      <DetailsCard
        title={m.you}
        rows={[
          { label: m.name, value: me.user.name ?? m.noName },
          { label: m.email, value: me.user.email },
          { label: m.userId, value: <code>{me.user.id}</code> },
        ]}
      />
      <DetailsCard
        title={m.organisation}
        rows={[
          { label: m.name, value: me.tenant.name },
          { label: m.organisationId, value: <code>{me.tenant.id}</code> },
          { label: m.role, value: m.roles[me.role] },
        ]}
      />
    </div>
  );
}
