"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { DropZone, FileItem, FileList, formatFileSize } from "@rensaar/ui";
import { fill } from "@/application/projects/view";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { opensPage } from "@/lib/opens-page";
import { sent } from "@/lib/send";
import type { StepResult, UploadTarget } from "@/server/equipment-steps";

const e = messages.equipment;
const u = e.upload;

/**
 * The Server Actions of 1 catalog: the app's for the organisation's, the
 * admin console's for the global one. A server page passes them in.
 */
export interface FileActions {
  startUpload(request: unknown): Promise<StepResult<UploadTarget>>;
  importFile(request: unknown): Promise<StepResult>;
  reviseItem(request: unknown): Promise<StepResult>;
}

type Mode =
  | { kind: "import" }
  /** A new revision of the item, from the version the page showed. */
  | { kind: "revise"; id: string; version: number };

type Step =
  | { state: "idle" }
  | { state: "uploading" | "reading"; file: File }
  | { state: "failed"; file?: File; message: string }
  | { state: "done"; file: File };

/**
 * 1 PVsyst file, sent straight from the browser to storage through a URL the
 * API signs for its exact size (ADR 033), then read by the backend into an
 * item or a revision. An import carries an Idempotency-Key: a retry of the
 * same file reuses it, so it makes 1 item.
 */
export function FileImport({
  kind,
  actions,
  mode,
  limit,
  onDone,
  className,
}: {
  kind: EquipmentKind;
  actions: FileActions;
  mode: Mode;
  /** The most bytes a file may have, as the API gives it. */
  limit: number;
  /** After a revision is added; an import opens the new item instead. */
  onDone?: () => void;
  className?: string;
}) {
  const k = e.kinds[kind];
  const router = useRouter();
  const [step, setStep] = useState<Step>({ state: "idle" });
  const key = useRef<{ file: File; value: string } | null>(null);
  // Next.js keeps this page's state while it is hidden (Cache Components), and
  // an import leaves it by a redirect, mid-upload. The upload goes back to
  // idle as the page hides, so a person who comes back can send a file.
  useLayoutEffect(() => () => setStep({ state: "idle" }), []);

  async function upload(file: File) {
    if (file.size === 0)
      return setStep({ state: "failed", file, message: u.empty });
    if (file.size > limit)
      return setStep({
        state: "failed",
        file,
        message: fill(u.tooLarge, { limit: formatFileSize(limit) }),
      });
    setStep({ state: "uploading", file });
    const target = await sent(actions.startUpload)({
      kind,
      fileName: file.name,
      sizeBytes: file.size,
    });
    if (!target) return setStep({ state: "idle" });
    if (!target.ok)
      return setStep({ state: "failed", file, message: target.message });
    const stored = await fetch(target.value.url, {
      method: "PUT",
      headers: target.value.headers,
      body: file,
    }).then(
      (r) => r.ok,
      () => false,
    );
    if (!stored) return setStep({ state: "failed", file, message: u.notSent });
    setStep({ state: "reading", file });
    const ref = { key: target.value.key, fileName: file.name };
    let result: StepResult | undefined;
    if (mode.kind === "import") {
      if (key.current?.file !== file)
        key.current = { file, value: crypto.randomUUID() };
      result = await sent(actions.importFile)({
        kind,
        ...ref,
        idempotencyKey: key.current.value,
      });
    } else {
      result = await sent(actions.reviseItem)({
        kind,
        id: mode.id,
        version: mode.version,
        ...ref,
      });
    }
    if (!result) return setStep({ state: "idle" });
    // A successful import redirects; a revision stays on the item's page.
    if (!result.ok)
      return setStep({ state: "failed", file, message: result.message });
    setStep({ state: "done", file });
    router.refresh();
    onDone?.();
  }

  // The reason a file failed shows once, in the drop zone's alert, which is
  // read out.
  const busy = step.state === "uploading" || step.state === "reading";
  return (
    <div className={className}>
      <DropZone
        hint={fill(k.hint, { limit: formatFileSize(limit) })}
        accept={k.accept}
        buttonLabel={u.choose}
        dropLabel={k.dropLabel}
        overLabel={u.over}
        wrongTypeLabel={k.wrongKind}
        disabled={busy}
        rejected={
          step.state === "failed"
            ? { title: u.failed, body: step.message }
            : undefined
        }
        onFiles={(files) => {
          const file = files[0];
          if (file) void opensPage(upload(file));
        }}
      />
      {"file" in step && step.file ? (
        <FileList aria-label={u.files}>
          <FileItem
            name={step.file.name}
            size={step.file.size}
            status={
              step.state === "failed"
                ? "error"
                : step.state === "done"
                  ? "done"
                  : "uploading"
            }
            uploadingLabel={step.state === "reading" ? u.reading : u.uploading}
          />
        </FileList>
      ) : null}
    </div>
  );
}
