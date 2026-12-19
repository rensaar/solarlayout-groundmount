import Link from "next/link";
import {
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
} from "@rensaar/ui";
import { SiteBoundaryArt } from "@solarlayout/ui/site/site-boundary-art";
import { fill, formatDate } from "@/application/projects/view";
import { formatArea, formatLength } from "@/application/site/view";
import { messages } from "@/lib/messages";
import { reviewPath, sitePath } from "@/lib/routes";
import { getLand } from "@/server/site";
import { ChangeInProgress } from "./change-in-progress";
import { LandUpload } from "./land-upload";

const s = messages.site;

/**
 * A project's land, on its page: with no site, what a site is and the upload
 * of a land file; with one, its current revision and the way to its map.
 * While a change is in progress, the way back to it takes the upload's place.
 */
export async function SiteSection({ projectId }: { projectId: string }) {
  const { current, inProgress, limit } = await getLand(projectId);
  const change = inProgress && (
    <ChangeInProgress
      draft={inProgress}
      action={
        <Button variant="secondary" size="sm" asChild>
          <Link href={reviewPath(projectId, inProgress.id)}>
            {s.inReview.action}
          </Link>
        </Button>
      }
    />
  );

  if (current === null) {
    return (
      <Card asChild>
        <section aria-labelledby="site-title">
          <CardHeader>
            <CardTitle id="site-title" level={2}>
              {s.title}
            </CardTitle>
          </CardHeader>
          <CardBody>
            {change ?? (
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
            )}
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
          {change}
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
