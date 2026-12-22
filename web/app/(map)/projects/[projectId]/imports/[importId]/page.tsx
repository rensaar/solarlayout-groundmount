import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FactsReview } from "@/components/site/facts-review";
import { ImportWizard } from "@/components/site/import-wizard/import-wizard";
import { ReviewSkeleton } from "@/components/site/review-skeleton";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { getProject } from "@/server/projects";
import { getReview } from "@/server/site";

export const metadata: Metadata = { title: messages.site.review.title };

const IMPORT_ID = /^simp_[0-9a-z]{26}$/;

export default function ReviewPage({
  params,
}: PageProps<"/projects/[projectId]/imports/[importId]">) {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <Review params={params} />
    </Suspense>
  );
}

async function Review({
  params,
}: Pick<PageProps<"/projects/[projectId]/imports/[importId]">, "params">) {
  const { projectId, importId } = await params;
  if (!IMPORT_ID.test(importId)) notFound();
  const [review, project] = await Promise.all([
    getReview(importId),
    getProject(projectId),
  ]);
  // Another organisation's import, or one of another project, is not found.
  if (review === null || review.now.import.projectId !== projectId) notFound();
  // An archived project's draft waits until the project is restored: its page
  // says so.
  if (project?.state === "archived") redirect(projectPath(projectId));
  // A closed import has nothing left to review: its project shows the result.
  if (review.now.import.state === "confirmed") redirect(sitePath(projectId));
  if (review.now.import.state === "discarded") redirect(projectPath(projectId));

  // Only a draft from a file has steps. One from the current revision changes
  // names and facts.
  const { progress } = review.now.import;
  return progress ? (
    <ImportWizard projectId={projectId} review={review} progress={progress} />
  ) : (
    <FactsReview projectId={projectId} review={review} />
  );
}
