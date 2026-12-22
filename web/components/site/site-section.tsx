import {
  Button,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  FormSection,
  Icon,
  Text,
} from "@rensaar/ui";
import { Map } from "lucide-react";
import { fill, formatDate } from "@/application/projects/view";
import { formatArea, formatLength } from "@/application/site/view";
import { messages } from "@/lib/messages";
import { reviewPath, sitePath } from "@/lib/routes";
import { getLand } from "@/server/site";
import { Link } from "@/components/leaving";
import { ChangeInProgress } from "./change-in-progress";
import { ChangeSite } from "./change-site";
import { LandUpload } from "./land-upload";

const s = messages.site;

/**
 * A project's land, the first section of its page: with no site, the upload
 * of a land file; with one, its current revision and the way to its map.
 * While a change is in progress, the way back to it takes the upload's place.
 */
export async function SiteSection({
  projectId,
  projectName,
  mayChange,
  archived,
}: {
  projectId: string;
  projectName: string;
  /** The person's role may change the site. */
  mayChange: boolean;
  /** The site is read only, and its change in progress waits. */
  archived: boolean;
}) {
  const { current, inProgress, limit } = await getLand(projectId);
  const change = inProgress && (
    <ChangeInProgress
      draft={inProgress}
      held={archived}
      action={
        archived ? undefined : (
          <Button variant="secondary" size="sm" asChild>
            <Link href={reviewPath(projectId, inProgress.id)}>
              {s.inReview.action}
            </Link>
          </Button>
        )
      }
    />
  );

  if (current === null && archived)
    return (
      <FormSection
        card
        aria-labelledby="site-title"
        title={<span id="site-title">{s.title}</span>}
        description={s.about}
      >
        {change ?? <Text tone="muted">{s.none}</Text>}
      </FormSection>
    );

  if (current === null) {
    return (
      <FormSection
        card
        aria-labelledby="site-title"
        title={<span id="site-title">{s.add.title}</span>}
        description={s.add.body}
      >
        {change ??
          (limit === null ? null : (
            <LandUpload projectId={projectId} limit={limit} />
          ))}
      </FormSection>
    );
  }

  const { site, revision } = current;
  const file = revision.source.file;
  const made = formatDate(revision.createdAt);
  return (
    <FormSection
      card
      aria-labelledby="site-title"
      title={<span id="site-title">{s.title}</span>}
      description={s.about}
      footer={
        <>
          <Button size="sm" asChild>
            <Link href={sitePath(projectId)}>
              <Icon icon={Map} />
              {s.open}
            </Link>
          </Button>
          {mayChange && !archived ? (
            <ChangeSite
              project={{ id: projectId, name: projectName }}
              site={{ id: site.id, version: site.version }}
              revisions={site.currentRevision.number}
              inProgress={inProgress}
              limit={limit}
            />
          ) : null}
        </>
      }
    >
      {change}
      <Text tone="muted">
        {file
          ? fill(s.revision, {
              revision: revision.number,
              file: file.name,
              date: made,
            })
          : fill(s.revisionEdited, { revision: revision.number, date: made })}
      </Text>
      <DescriptionList>
        <Figure label={s.figures.area} value={formatArea(revision.area)} />
        <Figure
          label={s.figures.perimeter}
          value={formatLength(revision.perimeter)}
        />
        <Figure label={s.figures.plots} value={revision.plots.length} />
        <Figure label={s.figures.obstacles} value={revision.obstacles.length} />
      </DescriptionList>
    </FormSection>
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
