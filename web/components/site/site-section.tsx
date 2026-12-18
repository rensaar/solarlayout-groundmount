import Link from "next/link";
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardDescription,
  CardFooter,
  CardHeader,
  CardHeading,
  CardTitle,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  SiteBoundaryArt,
} from "@rensaar/ui";
import { fill, formatDate } from "@/application/projects/view";
import { formatArea, formatLength } from "@/application/site/view";
import type { SiteImportOverview } from "@/domain/site";
import { messages } from "@/lib/messages";
import { reviewPath, sitePath } from "@/lib/routes";
import { getLand } from "@/server/site";
import { LandUpload } from "./land-upload";

const s = messages.site;

/**
 * A project's land, on its page: with no site, what a site is and the upload
 * of a land file; with one, its current revision and the way to its map.
 * Either way, each import still in review, to come back to.
 */
export async function SiteSection({ projectId }: { projectId: string }) {
  const { current, drafts, limit } = await getLand(projectId);
  const reviews = drafts.map((draft) => (
    <InReview key={draft.id} projectId={projectId} draft={draft} />
  ));

  if (current === null) {
    return (
      <Card asChild>
        <section aria-labelledby="site-title">
          <CardHeader>
            <CardTitle id="site-title" level={2}>
              {s.title}
            </CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            {reviews}
            <EmptyState
              art={<SiteBoundaryArt />}
              title={s.noSite.title}
              description={s.noSite.body}
              action={
                limit === null ? undefined : (
                  <LandUpload projectId={projectId} limit={limit} />
                )
              }
            />
          </CardBody>
        </section>
      </Card>
    );
  }

  const { revision } = current;
  const file = revision.source.file;
  const made = formatDate(revision.createdAt);
  return (
    <Card asChild>
      <section aria-labelledby="site-title">
        <CardHeader>
          <CardHeading>
            <CardTitle id="site-title" level={2}>
              {s.title}
            </CardTitle>
            <CardDescription>
              {file
                ? fill(s.revision, {
                    revision: revision.number,
                    file: file.name,
                    date: made,
                  })
                : fill(s.revisionEdited, {
                    revision: revision.number,
                    date: made,
                  })}
            </CardDescription>
          </CardHeading>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {reviews}
          <DescriptionList>
            <Figure label={s.figures.area} value={formatArea(revision.area)} />
            <Figure
              label={s.figures.perimeter}
              value={formatLength(revision.perimeter)}
            />
            <Figure label={s.figures.plots} value={revision.plots.length} />
            <Figure
              label={s.figures.obstacles}
              value={revision.obstacles.length}
            />
          </DescriptionList>
        </CardBody>
        <CardFooter>
          <Button size="sm" asChild>
            <Link href={sitePath(projectId)}>{s.open}</Link>
          </Button>
        </CardFooter>
      </section>
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <DescriptionItem>
      <DescriptionTerm>{label}</DescriptionTerm>
      <DescriptionDetails numeric>{value}</DescriptionDetails>
    </DescriptionItem>
  );
}

/** An import still in review: the draft is kept until it is confirmed or discarded. */
function InReview({
  projectId,
  draft,
}: {
  projectId: string;
  draft: SiteImportOverview;
}) {
  const date = formatDate(draft.createdAt);
  const file = draft.source.file;
  return (
    <Alert
      role="status"
      title={s.inReview.title}
      actions={
        <Button variant="secondary" size="sm" asChild>
          <Link href={reviewPath(projectId, draft.id)}>
            {s.inReview.action}
          </Link>
        </Button>
      }
    >
      {file
        ? fill(s.inReview.body, { file: file.name, date })
        : fill(s.inReview.bodyEdit, {
            revision: draft.startedFrom ?? "",
            date,
          })}
    </Alert>
  );
}
