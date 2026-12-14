import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AppShellBody,
  Heading,
  Table,
  TableBody,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableWrap,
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

// TODO(rensaar-ui#30): a DescriptionList in place of these tables with row
// headers, once @rensaar/ui ships one (docs/library-findings.md).
function Details({
  title,
  rows,
}: {
  title: string;
  rows: [string, React.ReactNode][];
}) {
  return (
    <section className="grid gap-3">
      <Heading level={2}>{title}</Heading>
      <TableWrap label={title}>
        <Table>
          <TableBody>
            {rows.map(([label, value]) => (
              <TableRow key={label}>
                <TableHeaderCell scope="row">{label}</TableHeaderCell>
                <TableCell>{value}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </section>
  );
}
