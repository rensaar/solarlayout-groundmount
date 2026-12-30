"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Toast, ToastViewport } from "@rensaar/ui";
import {
  ChangesBar,
  StepPanel,
  WizardBar,
  WizardLayout,
} from "@solarlayout/ui/site/import-wizard";
import type { FactLimits } from "@solarlayout/ui/site/shape-details";
import { SiteMap, type SiteMapHandle } from "@solarlayout/ui/site/site-map";
import { byOrigin } from "@/application/site/shapes";
import { currentStep, stepsOf, type StepId } from "@/application/site/wizard";
import { isCorrectedFile, type Review } from "@/application/site/view";
import {
  confirmImport,
  discardImport,
  redoChange,
  undoChange,
} from "@/components/site/actions";
import type { ImportProgress } from "@/domain/site";
import { siteImagery } from "@/lib/imagery";
import { WithEmail } from "@/components/with-email";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { ChangeNotes, DiscardDialog } from "../review-notes";
import { NOTHING, useChanges } from "../use-changes";
import { useLegend } from "../use-legend";
import { useReview } from "../use-review";
import type { Stage, Wizard } from "./stage";
import { useBoundary } from "./use-boundary";
import { placeOf, repairsOf, useCheck } from "./use-check";
import { useLook } from "./use-look";
import { useObstacles } from "./use-obstacles";
import { useQuestions } from "./use-questions";

const words = messages.site;
const { wizard } = words;

/**
 * An import from a land file, 1 step at a time: the boundary, the obstacles,
 * the questions, the check. A corrected file of the site's own land has only
 * the check of what it changes. Every change goes to the backend, which decides
 * it and says what is done; the steps show the draft as it is after it.
 */
export function ImportWizard({
  project,
  review,
  progress: first,
  limits,
}: {
  project: { id: string; name: string };
  review: Review;
  progress: ImportProgress;
  limits: FactLimits;
}) {
  const router = useRouter();
  const projectId = project.id;
  const { reread, ...now } = useReview(review);
  const { draft, shapes, facts } = now;
  const changes = useChanges(draft, reread);
  const { change, changeAnyway } = changes;
  const map = useRef<SiteMapHandle>(null);
  const corrected = isCorrectedFile(draft);
  // Different land starts with the land, which the user has not seen yet.
  const [chosen, setChosen] = useState<StepId | undefined>(
    draft.startedFrom !== undefined && !corrected && !draft.canUndo
      ? "boundary"
      : undefined,
  );
  const [said, setSaid] = useState<{ text: string; undo: "last" | object }>();
  // Its text stays while it fades out.
  const [saying, setSaying] = useState(false);
  // Each message has its own time on the screen, also when it takes the place of another.
  const [turn, setTurn] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const legend = useLegend();
  const steps = stepsOf(draft.progress ?? first);
  const at = corrected ? (chosen ?? "check") : currentStep(steps, chosen);
  const ref = { projectId, importId: draft.id };
  const undo = () => {
    setSaying(false);
    void change(async (version, now) =>
      // A second quick click leaves nothing to undo.
      now.canUndo ? undoChange({ ...ref, version }) : NOTHING,
    );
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

  const look = useLook(map);
  const w: Wizard = {
    ...now,
    look,
    shapes: inFile,
    byHand,
    onMap,
    land: review.land,
    from: review.from,
    limits,
    corrected,
    ref,
    pending: changes.pending,
    change,
    say: (text, back) => {
      setSaid({ text, undo: back });
      setSaying(true);
      setTurn((now) => now + 1);
    },
    go: (step) => {
      setSaying(false);
      setChosen(step);
    },
  };
  const boundary = useBoundary(w, at === "boundary");
  const obstacles = useObstacles(w);
  const questions = useQuestions(w);
  const [saving, setSaving] = useState(false);
  const save = () => {
    setSaving(true);
    // A confirmed draft opens the site. A refusal comes back, and so does the
    // save when a change just before it did not come through.
    void change((version) => confirmImport({ ...ref, version })).then(
      (isSaved) => {
        if (!isSaved) setSaving(false);
      },
    );
  };
  const check = useCheck(w, {
    map,
    isShown: at === "check",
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

  const { ticks } = stage;
  const about = saying ? said?.undo : undefined;
  // A message about a tick goes with it: when it is taken back, or is not on the screen.
  if (about && about !== "last" && !ticks?.holds(about)) setSaying(false);
  const undoSaid = () => {
    if (about === "last") return undo();
    if (about) ticks?.undo(about);
  };

  const canSave = draft.progress?.readyToConfirm === true;
  const reason = stage === check && check.reason && (
    <WithEmail>{check.reason}</WithEmail>
  );
  const primary =
    stage === check
      ? {
          label: words.edit.save,
          onClick: save,
          disabled: !canSave,
          loading: saving,
        }
      : stage.primary && { ...stage.primary, loading: changes.pending };

  const { screen, focus } = stage;
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    if (focus && focus.length > 0) map.current?.zoomTo(focus);
  }, [screen, focus]);

  const bar = {
    file: draft.source.file?.name ?? "",
    onLeave: () => router.push(projectPath(projectId)),
    onUndo: ticks?.canUndo
      ? () => ticks.undo()
      : draft.canUndo
        ? undo
        : undefined,
    onRedo: ticks?.canRedo
      ? () => ticks.redo()
      : draft.canRedo
        ? () =>
            void change(async (version, now) =>
              // A value typed just before leaves nothing to redo.
              now.canRedo ? redoChange({ ...ref, version }) : NOTHING,
            )
        : undefined,
    onDiscard: () => setDiscarding(true),
  };

  return (
    <>
      <WizardLayout
        words={words}
        className="h-full"
        bar={
          corrected ? (
            <ChangesBar
              {...bar}
              words={words}
              project={project.name}
              // The screens that this one opens have their own way back.
              onSave={stage === check ? save : undefined}
              canSave={canSave}
              reason={reason}
              saving={saving}
            />
          ) : (
            <WizardBar
              {...bar}
              project={project.name}
              words={words}
              steps={steps}
              current={at}
              onStep={w.go}
              primary={primary}
              reason={reason}
              leaveLabel={words.review.back}
            />
          )
        }
        covers={stage.covers}
        onCoversChange={stage.onCoversChange}
        screen={screen}
        closeUp={stage.closeUp ?? false}
        pending={changes.pending}
        onKeyDown={(event) => {
          const { target, currentTarget } = event;
          if (event.key !== "Escape" || event.defaultPrevented) return;
          // A menu or a list of answers over the page closes itself.
          if (!(target instanceof Node) || !currentTarget.contains(target))
            return;
          stage.onEscape?.();
        }}
        map={
          <SiteMap
            {...legend}
            words={words}
            className="h-full"
            mapRef={map}
            shapes={onMap}
            selectedIds={NONE}
            looks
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
        key={turn}
        tone="success"
        open={saying}
        onOpenChange={(open) => {
          if (!open) setSaying(false);
        }}
        action={
          <Button variant="link" onClick={undoSaid}>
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
          changeAnyway(async (version) => {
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
