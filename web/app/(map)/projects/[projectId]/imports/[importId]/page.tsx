import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { limitsOf } from "@/application/site/view";
import { ImportWizard } from "@/components/site/import-wizard/import-wizard";
import { ReviewSkeleton } from "@/components/site/review-skeleton";
import { SiteEdit } from "@/components/site/site-edit";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { getProject } from "@/server/projects";
import { getImport, getObstacleTypes, getReview } from "@/server/site";

const IMPORT_ID = /^simp_[0-9a-z]{26}$/;

export async function generateMetadata({
  params,
}: PageProps<"/projects/[projectId]/imports/[importId]">): Promise<Metadata> {
  const { importId } = await params;
  const found = IMPORT_ID.test(importId) ? await getImport(importId) : null;
  const { edit, review } = messages.site;
  return { title: found && !found.progress ? edit.title : review.title };
}

export default function ReviewPage({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]/imports/[importId]">) {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <Review params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Review({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]/imports/[importId]">) {
  const { projectId, importId } = await params;
  if (!IMPORT_ID.test(importId)) notFound();
  const [found, project] = await Promise.all([
    getImport(importId),
    getProject(projectId),
  ]);
  // Another organisation's import, or one of another project, is not found.
  if (found?.projectId !== projectId) notFound();
  // An archived project's draft waits until the project is restored: its page
  // says so.
  if (project?.state === "archived") redirect(projectPath(projectId));
  // A closed import has nothing left to review: its project shows the result.
  if (found.state === "confirmed") redirect(sitePath(projectId));
  if (found.state === "discarded") redirect(projectPath(projectId));

  // Every shape is read only for a draft that is open: this page is asked for
  // once more as its draft is saved.
  const [review, obstacleTypes] = await Promise.all([
    getReview(found),
    getObstacleTypes(),
  ]);

  // Only a draft from a file has steps. One from the current revision opens
  // Edit site.
  const { progress, startedFrom } = review.now.import;
  if (project === null) notFound();
  const limits = limitsOf(obstacleTypes.facts);
  if (progress)
    return (
      <ImportWizard
        project={{ id: projectId, name: project.name }}
        review={review}
        progress={progress}
        limits={limits}
      />
    );
  if (startedFrom === undefined) notFound();
  // Edit site opens at what the person chose on the site (lib/routes.ts).
  const { shape } = await searchParams;
  return (
    <SiteEdit
      project={{ id: projectId, name: project.name }}
      review={review}
      revision={startedFrom}
      obstacleTypes={obstacleTypes.items}
      limits={limits}
      startAt={typeof shape === "string" ? shape : undefined}
    />
  );
}
