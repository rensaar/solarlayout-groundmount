"use client";

import { useRef, useState } from "react";
import { Alert, DropZone, FileItem, FileList } from "@rensaar/ui";
import type { UploadFailure } from "@/application/site/file-problems";
import { fill } from "@/application/projects/view";
import { formatLimit } from "@/application/site/view";
import {
  startLandImport,
  startLandUpload,
} from "@/app/(app)/projects/site-actions";
import { messages } from "@/lib/messages";

const s = messages.site;
const u = s.upload;

const ACCEPT = ".kml,.kmz";

type Step =
  | { state: "idle" }
  | { state: "uploading" | "reading"; file: File }
  | { state: "failed"; title: string; body: string };

/** The words for a file that gave no draft: 1 SiteWords key per API code. */
function words(failure: UploadFailure): { title: string; body: string } {
  switch (failure.problem) {
    case "denied":
      return { title: u.failed, body: u.denied };
    case "notFound":
      return { title: u.failed, body: u.notFound };
    default: {
      const text = s.fileProblem[failure.problem];
      const limit =
        failure.limit === undefined ? "" : formatLimit(failure.limit);
      return {
        title: fill(text.title, { limit }),
        body: fill(text.body, { limit }),
      };
    }
  }
}

/**
 * A project's land file, sent straight from the browser to storage through
 * an address the API signs for its exact size (ADR 033), then read by the
 * backend into a draft, whose review opens. Whether a file is accepted is the
 * backend's to say: a refusal shows in the alert under the drop zone, which
 * is back at rest for the next file. A retry of the same file reuses its
 * Idempotency-Key, so it makes 1 draft.
 */
export function LandUpload({
  projectId,
  limit,
}: {
  projectId: string;
  /** The largest land file accepted, in bytes, as the API gives it. */
  limit: number;
}) {
  const [step, setStep] = useState<Step>({ state: "idle" });
  const key = useRef<{ file: File; value: string } | null>(null);

  async function send(file: File) {
    setStep({ state: "uploading", file });
    const target = await startLandUpload({
      fileName: file.name,
      sizeBytes: file.size,
    });
    if (!target.ok)
      return setStep({ state: "failed", ...words(target.failure) });
    const sent = await fetch(target.value.url, {
      method: "PUT",
      headers: target.value.headers,
      body: file,
    }).then(
      (r) => r.ok,
      () => false,
    );
    if (!sent)
      return setStep({ state: "failed", title: u.failed, body: u.notSent });
    setStep({ state: "reading", file });
    if (key.current?.file !== file)
      key.current = { file, value: crypto.randomUUID() };
    // A draft opens its review; only a refusal comes back.
    const result = await startLandImport({
      projectId,
      key: target.value.key,
      fileName: file.name,
      idempotencyKey: key.current.value,
    });
    if (!result.ok) setStep({ state: "failed", ...words(result.failure) });
  }

  const busy = step.state === "uploading" || step.state === "reading";
  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <DropZone
        hint={fill(u.help, { limit: formatLimit(limit) })}
        accept={ACCEPT}
        buttonLabel={u.action}
        dropLabel={u.drag}
        overLabel={u.over}
        wrongTypeLabel={u.wrongType}
        disabled={busy}
        onFiles={(files) => {
          const file = files[0];
          if (file) void send(file);
        }}
      />
      {busy ? (
        <FileList aria-label={u.files}>
          <FileItem
            name={step.file.name}
            size={step.file.size}
            status="uploading"
            uploadingLabel={step.state === "reading" ? u.reading : u.uploading}
          />
        </FileList>
      ) : null}
      {step.state === "failed" ? (
        <Alert tone="danger" title={step.title} role="alert">
          {step.body}
        </Alert>
      ) : null}
    </div>
  );
}
