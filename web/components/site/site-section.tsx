import {
  Alert,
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
import { fill, formatDate, plural } from "@/application/projects/view";
import { formatArea, formatLength } from "@/application/site/view";
import type { SiteRevision } from "@/domain/site";
import { messages } from "@/lib/messages";
import { reviewPath, sitePath } from "@/lib/routes";
import { getLand } from "@/server/site";
import { Link } from "@/components/leaving";
import { ChangeInProgress, continueLabel } from "./change-in-progress";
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
  confirmed,
}: {
  projectId: string;
  projectName: string;
  /** The person's role may change the site. */
  mayChange: boolean;
  /** The site is read only, and its change in progress waits. */
  archived: boolean;
  /** The revision that the person's import just made, to say what became of it. */
  confirmed?: number;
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
              {continueLabel(inProgress)}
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
      {confirmed === revision.number ? <Confirmed revision={revision} /> : null}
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

/** What an import made of the site, on the page that opens after it. */
function Confirmed({ revision }: { revision: SiteRevision }) {
  const { number, source, plots, obstacles } = revision;
  const { count } = s.summary;
  const first = number === 1;
  return (
    <Alert
      tone="success"
      role="status"
      title={
        first
          ? s.confirmed.first.title
          : fill(s.confirmed.next.title, { revision: number })
      }
    >
      {first
        ? fill(s.confirmed.first.body, {
            revision: number,
            plots: plural(plots.length, count.plot),
            obstacles: plural(obstacles.length, count.obstacle),
          })
        : fill(s.confirmed.next.body, {
            file: source.file?.name ?? "",
            previous: number - 1,
          })}
    </Alert>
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
