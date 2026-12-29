import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { fill } from "@/application/projects/view";
import { Suspense } from "react";
import {
  buildableShown,
  formatArea,
  mayChangeSite,
  revisionsShown,
  siteShapes,
} from "@/application/site/view";
import { ReviewSkeleton } from "@/components/site/review-skeleton";
import { SiteView } from "@/components/site/site-view";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { getProject } from "@/server/projects";
import {
  getChangeInProgress,
  getLandFileLimit,
  getSitePage,
} from "@/server/site";
import { getMe } from "@/server/tenancy";

export const metadata: Metadata = { title: messages.site.page.title };

export default function SitePage({
  params,
}: PageProps<"/projects/[projectId]/site">) {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <Site params={params} />
    </Suspense>
  );
}

async function Site({
  params,
}: Pick<PageProps<"/projects/[projectId]/site">, "params">) {
  const { projectId } = await params;
  const project = await getProject(projectId);
  if (project === null) notFound();
  const [page, me, limit, inProgress] = await Promise.all([
    getSitePage(projectId),
    getMe(),
    getLandFileLimit(),
    getChangeInProgress(projectId),
  ]);
  // A project with no site gets one from its own page, which has the upload.
  if (page === null) redirect(projectPath(projectId));

  const { site, revision, revisions, preview } = page;
  return (
    <SiteView
      project={{ id: projectId, name: project.name }}
      description={fill(messages.site.page.description, {
        project: project.name,
        revision: revision.number,
        area: formatArea(revision.area),
      })}
      site={{ id: site.id, version: site.version }}
      shapes={siteShapes(revision)}
      area={revision.area.value}
      sumOfPlotAreas={
        revision.plotsShareLand ? revision.sumOfPlotAreas.value : undefined
      }
      outerEdge={revision.perimeter.value}
      plotSetback={revision.plotSetback.distance.value}
      revisions={revisionsShown(revisions, {
        me: me.user,
        you: messages.site.page.me,
        other: messages.site.page.otherMember,
      })}
      buildable={buildableShown(preview)}
      limit={limit}
      inProgress={inProgress}
      archived={project.state === "archived"}
      mayChange={mayChangeSite(me.permissions)}
    />
  );
}
