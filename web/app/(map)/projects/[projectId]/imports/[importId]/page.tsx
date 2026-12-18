import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ImportReview } from "@/components/site/import-review";
import { ReviewSkeleton } from "@/components/site/review-skeleton";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { getProjectSite, getReview } from "@/server/site";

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
  const [review, current] = await Promise.all([
    getReview(importId),
    getProjectSite(projectId),
  ]);
  // Another organisation's import, or one of another project, is not found.
  if (review === null || review.import.projectId !== projectId) notFound();
  // A closed import has nothing left to review: its project shows the result.
  if (review.import.state === "confirmed") redirect(sitePath(projectId));
  if (review.import.state === "discarded") redirect(projectPath(projectId));

  return (
    <ImportReview
      projectId={projectId}
      draft={review.import}
      shapes={review.shapes}
      facts={review.facts}
      parts={review.parts}
      land={review.land}
      changes={review.changes}
      nextRevision={(current?.revision.number ?? 0) + 1}
    />
  );
}
