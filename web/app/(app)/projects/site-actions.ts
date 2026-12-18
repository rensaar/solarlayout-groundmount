"use server";

import { redirect } from "next/navigation";
import {
  fileProblemKey,
  type UploadFailure,
} from "@/application/site/file-problems";
import type { LandFileUpload } from "@/domain/site";
import { reviewPath } from "@/lib/routes";
import { landImportSchema, landUploadSchema } from "@/lib/validation/site";
import * as site from "@/server/site";

// A project's land file, in 2 steps around the browser's PUT to storage.
// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which reads the file, decides
// whether it gives a draft and checks the caller's permission again.

export type LandStep<T> =
  { ok: true; value: T } | { ok: false; failure: UploadFailure };

/** Signs a PUT of the land file to storage, for the browser to send it. */
export async function startLandUpload(
  request: unknown,
): Promise<LandStep<Pick<LandFileUpload, "key" | "url" | "headers">>> {
  const { fileName, sizeBytes } = landUploadSchema.parse(request);
  const outcome = await site.startUpload(fileName, sizeBytes);
  if (outcome.ok) {
    const { key, url, headers } = outcome.upload;
    return { ok: true, value: { key, url, headers } };
  }
  if (outcome.reason === "denied")
    return { ok: false, failure: { problem: "denied" } };
  return {
    ok: false,
    failure: { problem: "tooLarge", limit: outcome.limit },
  };
}

/** Starts a draft from the uploaded file, then opens its review. */
export async function startLandImport(
  request: unknown,
): Promise<LandStep<never>> {
  const { projectId, key, fileName, idempotencyKey } =
    landImportSchema.parse(request);
  const outcome = await site.startImport(
    projectId,
    { key, fileName },
    idempotencyKey,
  );
  if (outcome.ok) redirect(reviewPath(projectId, outcome.import.id));
  if (outcome.reason === "denied")
    return { ok: false, failure: { problem: "denied" } };
  if (outcome.reason === "file") {
    const key = fileProblemKey(outcome.problem);
    return {
      ok: false,
      failure: key
        ? { problem: key, limit: outcome.limit }
        : { problem: "notFound" },
    };
  }
  // A file never conflicts with the project's site: its shapes are matched
  // with it. Any other answer is the error page's.
  throw new Error(`Unexpected answer to a land import: ${outcome.reason}`);
}
