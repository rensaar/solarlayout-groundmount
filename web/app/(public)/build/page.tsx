import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Container,
  Heading,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHeaderCell,
  TableRow,
  TableWrap,
  Text,
} from "@rensaar/ui";
import { messages } from "@/lib/messages";
import { getBuildInfo } from "@/server/system";

const m = messages.build;

export const metadata: Metadata = { title: m.title, description: m.lead };

// The static shell prerenders; the build details stream in at request time.
export default function BuildPage() {
  return (
    <Container className="grid max-w-tablet gap-6 py-8">
      <Heading level={1}>{m.title}</Heading>
      <Text tone="muted">{m.lead}</Text>
      <Suspense fallback={<BuildDetailsSkeleton />}>
        <BuildDetails />
      </Suspense>
    </Container>
  );
}

async function BuildDetails() {
  const build = await getBuildInfo();
  // TODO(rensaar-ui#30): a DescriptionList in place of this 2-row table with
  // row headers, once @rensaar/ui ships one (docs/library-findings.md).
  return (
    <TableWrap label={m.title}>
      <Table>
        <TableBody>
          <TableRow>
            <TableHeaderCell scope="row">{m.version}</TableHeaderCell>
            <TableCell>
              <code>{build.version}</code>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHeaderCell scope="row">{m.commit}</TableHeaderCell>
            <TableCell>
              <code title={build.commit}>{build.shortCommit}</code>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableWrap>
  );
}

function BuildDetailsSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-1/2" />
    </div>
  );
}
