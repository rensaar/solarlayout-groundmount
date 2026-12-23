"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Toast, ToastViewport } from "@rensaar/ui";
import { StepPanel, WizardLayout } from "@solarlayout/ui/site/import-wizard";
import { SiteMap, type SiteMapHandle } from "@solarlayout/ui/site/site-map";
import { byOrigin } from "@/application/site/shapes";
import { currentStep, stepsOf, type StepId } from "@/application/site/wizard";
import type { Review } from "@/application/site/view";
import {
  confirmImport,
  discardImport,
  redoChange,
  undoChange,
} from "@/components/site/actions";
import type { ImportProgress } from "@/domain/site";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { ChangeNotes, DiscardDialog } from "../review-notes";
import { useChanges } from "../use-changes";
import { useLegend } from "../use-legend";
import { useReview } from "../use-review";
import type { Stage, Wizard } from "./stage";
import { useBoundary } from "./use-boundary";
import { placeOf, repairsOf, useCheck } from "./use-check";
import { useObstacles } from "./use-obstacles";
import { useQuestions } from "./use-questions";

const words = messages.site;
const { wizard } = words;

/**
 * An import from a land file, 1 step at a time: the boundary, the obstacles,
 * the questions, the check. Every change goes to the backend, which decides
 * it and says what is done; the steps show the draft as it is after it.
 */
export function ImportWizard({
  projectId,
  review,
  progress: first,
}: {
  projectId: string;
  review: Review;
  progress: ImportProgress;
}) {
  const router = useRouter();
  const { reread, ...now } = useReview(review);
  const { draft, shapes, facts } = now;
  const changes = useChanges(draft, reread);
  const { change } = changes;
  const map = useRef<SiteMapHandle>(null);
  // A new file for a site that exists starts with its land, which the user
  // has not seen yet, also when some of it is matched already.
  const [chosen, setChosen] = useState<StepId | undefined>(
    draft.startedFrom !== undefined && !draft.canUndo ? "boundary" : undefined,
  );
  const [said, setSaid] = useState<{ text: string; undo: () => void }>();
  const [discarding, setDiscarding] = useState(false);
  const legend = useLegend();
  const steps = stepsOf(draft.progress ?? first);
  const at = currentStep(steps, chosen);
  const ref = { projectId, importId: draft.id };
  const undo = () => {
    setSaid(undefined);
    change((version) => undoChange({ ...ref, version }));
  };

  const { inFile, byHand } = useMemo(
    () => byOrigin(shapes, facts),
    [shapes, facts],
  );
  const onMap = useMemo(() => {
    const asked = new Set(draft.progress?.areasToFix.map((it) => it.place));
    const hints = new Map(
      repairsOf({ shapes, facts }).map((it) => [placeOf(it.id), it.text]),
    );
    return [...inFile, ...byHand].map((shape) =>
      shape.use === "plot" ||
      shape.use === "obstacle" ||
      asked.has(Number(shape.id))
        ? { ...shape, hint: hints.get(shape.id) }
        : { ...shape, statuses: undefined, defect: undefined },
    );
  }, [shapes, inFile, byHand, facts, draft.progress]);

  const w: Wizard = {
    ...now,
    shapes: inFile,
    byHand,
    onMap,
    land: review.land,
    from: review.from,
    ref,
    pending: changes.pending,
    change,
    say: (text, back) => setSaid({ text, undo: back === "last" ? undo : back }),
    go: (step) => {
      setSaid(undefined);
      setChosen(step);
    },
  };
  const boundary = useBoundary(w);
  const obstacles = useObstacles(w);
  const questions = useQuestions(w);
  const check = useCheck(w, {
    map,
    onConfirm: () =>
      // A confirmed draft opens the site; only a refusal comes back.
      change((version) => confirmImport({ ...ref, version })),
    onObstacles: (what) => {
      obstacles.show(what);
      setChosen("obstacles");
    },
  });
  const outOfDate = draft.readiness.blockers.some(
    (it) => it.kind === "out-of-date",
  );
  const stage: Stage = outOfDate
    ? {
        screen: "out-of-date",
        panel: (
          <StepPanel
            title={wizard.check.outOfDate.title}
            body={wizard.check.outOfDate.body}
            primary={{
              label: wizard.check.outOfDate.action,
              onClick: () => setDiscarding(true),
            }}
          />
        ),
      }
    : { boundary, obstacles, questions, check }[at];

  const { screen, focus } = stage;
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    if (focus && focus.length > 0) map.current?.zoomTo(focus);
  }, [screen, focus]);

  return (
    <>
      <WizardLayout
        words={words}
        className="h-full"
        file={draft.source.file?.name ?? ""}
        steps={steps}
        current={at}
        onStep={w.go}
        onLeave={() => router.push(projectPath(projectId))}
        leaveLabel={words.review.back}
        onUndo={draft.canUndo ? undo : undefined}
        onRedo={
          draft.canRedo
            ? () =>
                change(async (version, now) =>
                  // A value typed just before leaves nothing to redo.
                  now.canRedo ? redoChange({ ...ref, version }) : undefined,
                )
            : undefined
        }
        onDiscard={() => setDiscarding(true)}
        screen={screen}
        closeUp={stage.closeUp ?? false}
        pending={changes.pending}
        map={
          <SiteMap
            {...legend}
            words={words}
            className="h-full"
            mapRef={map}
            shapes={onMap}
            selectedIds={NONE}
            onSelectedIdsChange={ignore}
            tools={false}
            startAt={focus}
            imagery={siteImagery}
            toasts={<ToastViewport within="map" />}
            {...stage.map}
          />
        }
      >
        {stage.panel}
      </WizardLayout>

      <Toast
        tone="success"
        open={said !== undefined}
        onOpenChange={(open) => {
          if (!open) setSaid(undefined);
        }}
        action={
          <Button variant="link" onClick={() => said?.undo()}>
            {wizard.undo}
          </Button>
        }
        actionAltText={wizard.undo}
        dismissLabel={messages.states.close}
      >
        {said?.text}
      </Toast>
      <ChangeNotes changes={changes} />
      <DiscardDialog
        words={wizard.discard}
        open={discarding}
        onOpenChange={setDiscarding}
        pending={changes.pending}
        // A discarded draft opens the project; only a refusal comes back.
        onDiscard={() =>
          change(async (version) => {
            const step = await discardImport({ ...ref, version });
            setDiscarding(false);
            return step;
          })
        }
      />
    </>
  );
}

const NONE: readonly string[] = [];
const ignore = () => undefined;
