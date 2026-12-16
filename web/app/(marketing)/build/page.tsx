import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Card,
  CardBody,
  Container,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  PageHeader,
  Skeleton,
} from "@rensaar/ui";
import { messages } from "@/lib/messages";
import { LoadingRegion } from "@/components/skeletons";
import { getBuildInfo } from "@/server/system";

const m = messages.build;

export const metadata: Metadata = { title: m.title, description: m.lead };

// The static shell prerenders; the build details stream in at request time.
export default function BuildPage() {
  return (
    <Container className="flex max-w-prose flex-col gap-6 py-12">
      <PageHeader title={m.title} description={m.lead} />
      <Card>
        <CardBody className="py-2">
          <Suspense fallback={<BuildDetailsSkeleton />}>
            <BuildDetails />
          </Suspense>
        </CardBody>
      </Card>
    </Container>
  );
}

async function BuildDetails() {
  const build = await getBuildInfo();
  return (
    <DescriptionList>
      <DescriptionItem>
        <DescriptionTerm>{m.version}</DescriptionTerm>
        <DescriptionDetails>
          <code>{build.version}</code>
        </DescriptionDetails>
      </DescriptionItem>
      <DescriptionItem>
        <DescriptionTerm>{m.commit}</DescriptionTerm>
        <DescriptionDetails>
          <code title={build.commit}>{build.shortCommit}</code>
        </DescriptionDetails>
      </DescriptionItem>
    </DescriptionList>
  );
}

function BuildDetailsSkeleton() {
  return (
    <LoadingRegion className="grid gap-4 py-2">
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-1/2" />
    </LoadingRegion>
  );
}
