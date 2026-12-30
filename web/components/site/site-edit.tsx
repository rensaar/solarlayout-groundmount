"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Info } from "lucide-react";
import { ToastViewport } from "@rensaar/ui";
import type { MapPosition } from "@solarlayout/ui/map-base";
import { type Adding, EditSite } from "@solarlayout/ui/site/edit-site";
import type {
  FactLimits,
  ShapeFacts,
} from "@solarlayout/ui/site/shape-details";
import {
  SiteMap,
  type SiteMapHandle,
  type SiteMapProps,
  type SiteShape,
} from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { askedOf, toSolveOf } from "@/application/site/overlaps";
import { solvedGroups } from "@/application/site/solved-overlaps";
import {
  descriptionOf,
  givenSetback,
  type Review,
  savedChanges,
  setbackShown,
} from "@/application/site/view";
import {
  addObstacle,
  bringBackObstacle,
  describeShape,
  givePlotSetback,
  discardImport,
  redoChange,
  redrawObstacle,
  removeObstacle,
  saveSiteEdit,
  undoChange,
} from "@/components/site/actions";
import { notify } from "@/components/notices";
import { drawnGeometry } from "@/application/site/drawing";
import { useLeaving, useUnsaved } from "@/components/leaving";
import type {
  Geometry,
  ObstacleType,
  ObstacleTypeToDraw,
  ShapeKind,
} from "@/domain/site";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { leaveEdit } from "./leave-edit";
import { ChangeNotes, DiscardDialog } from "./review-notes";
import { useBuildable } from "./use-buildable";
import { useChanges } from "./use-changes";
import { nameOf } from "./import-wizard/stage";
import { useOverlapQuestion } from "./use-overlap-question";
import { useDrawnShape } from "./use-drawn-shape";
import { useLegend } from "./use-legend";
import { useReview } from "./use-review";

const e = messages.site.edit;
const w = messages.site.wizard;

/** The words for drawing a form of this type. A point is placed at once, so it has nothing to finish or remove. */
const drawWords = (kind: ShapeKind, type: ObstacleType) => {
  const { noun } = e.draw;
  const { cancel } = e;
  if (kind === "point")
    return { cancel, place: fill(e.draw.point.place, { noun: noun[type] }) };
  const { place, finish, removeLast } = e.draw[kind];
  return { cancel, place, finish, removeLast };
};

/** From this many corners on, the person is asked before the drawing is lost. */
const ASKS_FROM = 3;

/** An obstacle's place among the shapes, and where the person moved it. */
interface Moved {
  id: string;
  at: MapPosition;
}

/** What an obstacle that was added by hand was drawn as. */
const kindOf = ({ geometry }: SiteShape): ShapeKind =>
  geometry.type === "Point"
    ? "point"
    : geometry.type === "Polygon"
      ? "area"
      : "line";

/** What the person draws: a type, and the form when they chose 1. */
type Drawn = Adding & { type: ObstacleType };

/** A shape on its way to the draft. */
interface Sent {
  /** The person still has it before them. */
  isShown: () => boolean;
  added: () => void;
  failed: () => void;
}

/**
 * Edit site: a draft of the site's current revision, in which a person
 * adds and removes obstacles, brings them back and changes names and facts. Nothing
 * changes on the site until they save.
 */
export function SiteEdit({
  project,
  review,
  revision,
  obstacleTypes,
  limits,
  startAt,
}: {
  project: { id: string; name: string };
  review: Review;
  /** The revision that the draft started from. */
  revision: number;
  /** Each obstacle type with its ways to draw, in the order to list them. */
  obstacleTypes: ObstacleTypeToDraw[];
  limits: FactLimits;
  /** The plot or obstacle that the person chose on the site, by its place. */
  startAt?: string;
}) {
  const { draft, shapes, byId, shapeNow, reread } = useReview(review);
  const changes = useChanges(draft, reread);
  const { change, pending } = changes;
  /** The overlap that is asked: by its pair, or the first to solve. */
  const [asking, setAsking] = useState<{ pair: string } | "first">();
  /** What the last answer did, until the draft changes again. */
  const [solvedNow, setSolvedNow] = useState<string>();
  const buildable = useBuildable(project.id, draft);
  const router = useRouter();
  const map = useRef<SiteMapHandle>(null);
  // What was chosen is open, or it was removed on the way here.
  const chosen = startAt === undefined ? undefined : byId.get(startAt);
  const wasRemoved = chosen?.use === "left-out";
  const [selectedId, setSelectedId] = useState(
    wasRemoved ? undefined : chosen?.id,
  );
  /** What was just removed, by its place. */
  const [removedId, setRemovedId] = useState(
    wasRemoved ? chosen.id : undefined,
  );
  const [discarding, setDiscarding] = useState(false);
  /** From the click until the page leaves for the site. */
  const [saving, setSaving] = useState(false);
  useEffect(() => () => setSaving(false), []);
  /** The obstacles whose removal or return is on its way, so that a second click asks for nothing. */
  const moving = useRef(new Set<string>());
  const ref = { projectId: project.id, importId: draft.id };

  const [adding, setAdding] = useState<Adding>();
  /** The point that the person placed, until its answer is here. */
  const [placed, setPlaced] = useState<MapPosition>();
  /** The same now, for an answer that comes later. */
  const placedNow = useRef<MapPosition>(undefined);
  /** What was just added, by its place, and what it was drawn as. */
  const [added, setAdded] = useState<{ id: string; as: Drawn }>();
  const drawn = useDrawnShape();
  const legend = useLegend();
  /** The obstacle that is moved or drawn again, by its place. */
  const [redrawingId, setRedrawingId] = useState<string>();
  /** The point that is on its way to another place. */
  const [moved, setMoved] = useState<Moved>();
  /** The person knows that a drag moves a point: they moved 1, or went on from the message that says so. */
  const [knowsDrag, setKnowsDrag] = useState(false);
  /** What screen readers hear of a new place or shape, which others see. */
  const [said, setSaid] = useState<string>();
  const selected = selectedId === undefined ? undefined : byId.get(selectedId);
  // An undo may have taken it away.
  const redrawn =
    selected?.redrawable && selected.id === redrawingId ? selected : undefined;
  const canDrag =
    selected?.use === "obstacle" &&
    selected.redrawable === true &&
    kindOf(selected) === "point";
  const drawnType = redrawn?.obstacleType ?? adding?.type;
  const isDrawing = drawnType !== undefined;
  const waysOf = (type: ObstacleType) =>
    obstacleTypes.find((it) => it.type === type)?.waysToDraw ?? [];
  const way =
    drawnType &&
    (waysOf(drawnType).find(({ kind }) => kind === adding?.form) ??
      waysOf(drawnType)[0]);
  const kind = redrawn ? kindOf(redrawn) : way?.kind;
  const { leave } = useLeaving();
  const count = drawn.corners.length;
  useUnsaved(
    drawnType && kind && kind !== "point" && count >= ASKS_FROM && !drawn.isSent
      ? {
          ...e.draw.leave,
          text: redrawn
            ? fill(e.draw.leave.again, { name: redrawn.name })
            : fill(e.draw.leave[kind], {
                noun: e.draw.noun[drawnType],
                count,
              }),
        }
      : undefined,
    drawn.clear,
  );
  // The next step is on the map. Someone with a keyboard has the cross there.
  useEffect(() => {
    if (isDrawing) map.current?.focus();
  }, [isDrawing]);

  /** Ends what the map says of the last change. */
  function clearSaid() {
    setRemovedId(undefined);
    setSolvedNow(undefined);
  }

  /** Begins to move or draw again the obstacle, or with undefined leaves it as it is. */
  function redraw(id: string | undefined) {
    drawn.clear();
    setSaid(undefined);
    setRedrawingId(id);
  }

  /** Holds the point that is on its way to the draft, or none. */
  function hold(at: MapPosition | undefined) {
    placedNow.current = at;
    setPlaced(at);
  }

  function add(next: Adding | undefined) {
    drawn.clear();
    hold(undefined);
    setAdding(next);
    // The details of the last one make room.
    if (next) setSelectedId(undefined);
    setAdded(undefined);
    clearSaid();
  }

  function select(id: string | undefined) {
    setAsking(undefined);
    setSolvedNow(undefined);
    if (canDrag) setKnowsDrag(true);
    redraw(undefined);
    hold(undefined);
    setAdding(undefined);
    setAdded(undefined);
    setSelectedId(id);
  }

  /**
   * Adds what was drawn, which ends the drawing: its details open, with the
   * way to the next one over the map. It stays on the map as it was drawn
   * until the draft has it.
   */
  function addDrawn(as: Drawn, geometry: Geometry, shape: Sent) {
    let place: number | undefined;
    let addedBefore = 0;
    /** The person may have gone on to something else. */
    const end = () => {
      const isShown = shape.isShown();
      shape.added();
      if (isShown) setAdding(undefined);
      return isShown;
    };
    change(
      async (version, before) => {
        addedBefore = before.changes?.added ?? 0;
        const result = await addObstacle({
          ...ref,
          version,
          type: as.type,
          geometry,
        });
        if (result?.ok) place = result.place;
        else if (result) shape.failed();
        return result;
      },
      () => {
        if (!end() || place === undefined) return;
        const id = String(place);
        setSelectedId(id);
        setAdded({ id, as });
      },
      // The draft says whether it was added.
      (draft) =>
        (draft.changes?.added ?? 0) > addedBefore ? end() : shape.failed(),
    );
  }

  function place(as: Drawn, at: MapPosition) {
    // What comes after the save would be lost, and 1 is on its way already.
    if (saving || placedNow.current) return;
    hold(at);
    const done = () => {
      if (placedNow.current === at) hold(undefined);
    };
    addDrawn(as, drawnGeometry("point", [at]), {
      isShown: () => placedNow.current === at,
      added: done,
      failed: done,
    });
  }

  function finish(as: Drawn, kind: ShapeKind) {
    const [first, ...others] = drawn.corners;
    if (saving || drawn.isSent || first === undefined) return;
    addDrawn(as, drawnGeometry(kind, [first, ...others]), drawn.send());
  }

  /**
   * Sends an obstacle's new shape. Without an answer the draft says whether
   * it has it.
   */
  function reshape(
    shape: SiteShape,
    geometry: Geometry,
    answered: (isDone: boolean) => void,
  ) {
    setSaid(undefined);
    clearSaid();
    const done = () => {
      answered(true);
      setRedrawingId((now) => (now === shape.id ? undefined : now));
      setSaid(fill(e.redraw[kindOf(shape)].done, { name: shape.name }));
    };
    let before = "";
    const drawnNow = () => JSON.stringify(shapeNow(shape).geometry);
    change(
      async (version) => {
        before = drawnNow();
        const result = await redrawObstacle({
          ...ref,
          version,
          place: Number(shape.id),
          geometry,
        });
        if (result && !result.ok) answered(false);
        return result;
      },
      done,
      () => (drawnNow() === before ? answered(false) : done()),
    );
  }

  function moveTo(shape: SiteShape, at: MapPosition) {
    // What comes after the save would be lost.
    if (saving) return;
    const to = { id: shape.id, at };
    setMoved(to);
    setKnowsDrag(true);
    reshape(shape, drawnGeometry("point", [at]), () =>
      setMoved((now) => (now === to ? undefined : now)),
    );
  }

  /** Sends the line or the area that was drawn again. The old one stays until the draft has it. */
  function finishAgain(shape: SiteShape) {
    const [first, ...others] = drawn.corners;
    if (saving || drawn.isSent || first === undefined) return;
    const sent = drawn.send();
    reshape(
      shape,
      drawnGeometry(kindOf(shape), [first, ...others]),
      (isDone) => (isDone ? sent.added() : sent.failed()),
    );
  }

  const movedAt = moved?.id === selectedId ? moved?.at : undefined;
  /** The point on the map that the draft does not have yet. */
  const pointOnItsWay = redrawn ? movedAt : placed;
  const points = useMemo(
    () => (pointOnItsWay ? [pointOnItsWay] : []),
    [pointOnItsWay],
  );

  function move(
    id: string,
    step: typeof removeObstacle | typeof bringBackObstacle,
    done?: () => void,
  ) {
    if (moving.current.has(id)) return;
    moving.current.add(id);
    clearSaid();
    change(
      async (version) => {
        const result = await step({ ...ref, version, place: Number(id) });
        if (!result?.ok) moving.current.delete(id);
        return result;
      },
      () => {
        moving.current.delete(id);
        done?.();
      },
    );
  }

  async function describe(facts: ShapeFacts) {
    const shape = selectedId === undefined ? undefined : byId.get(selectedId);
    if (shape === undefined) return false;
    clearSaid();
    return change((version) =>
      describeShape({
        ...ref,
        version,
        place: Number(shape.id),
        ...descriptionOf(shapeNow(shape), facts),
      }),
    );
  }

  function save() {
    // Up to 2 corners go without a question. A shape on its way is saved too.
    if (!drawn.isSent) drawn.clear();
    setSaving(true);
    change(async (version, draft, missed) => {
      // The person was told what did not come through, and decides again.
      if (missed) {
        setSaving(false);
        return undefined;
      }
      const step = await saveSiteEdit({ ...ref, version });
      if (!step?.ok || !("revision" in step)) {
        setSaving(false);
        return step;
      }
      notify({
        title: fill(e.saved, { revision: step.revision }),
        text: savedChanges(draft.changes, {
          kinds: e.savedChanges,
          separator: messages.site.details.head.separator,
        }),
      });
      router.push(sitePath(project.id));
      return { ok: true, left: true };
    });
  }

  const steps = (step: typeof undoChange) => () => {
    clearSaid();
    redraw(undefined);
    change(async (version, now) =>
      // A value typed just before leaves nothing to redo.
      step === redoChange && !now.canRedo
        ? undefined
        : step({ ...ref, version }),
    );
  };
  const types = useMemo(
    () =>
      obstacleTypes.map(({ type, waysToDraw }) => ({
        type,
        forms: waysToDraw.map(({ kind }) => kind),
      })),
    [obstacleTypes],
  );
  /** What the person can do next, with a mouse and with the cross. */
  function guide(
    type: ObstacleType,
    kind: ShapeKind,
  ): Pick<
    NonNullable<SiteMapProps["message"]>,
    "text" | "textAtCross" | "textOnFirst" | "problem"
  > {
    const noun = e.draw.noun[type];
    if (kind !== "point" && count > 0) {
      const { next, nextAtCross, nextOrFinish } = e.draw[kind];
      const { crossesItself, onFirst } = e.draw.area;
      if (drawn.problem === "crosses-itself")
        return { text: crossesItself, problem: true };
      return drawn.finish !== undefined &&
        drawn.problem !== "closing-line-crosses"
        ? {
            text: nextOrFinish,
            textAtCross: nextAtCross,
            textOnFirst: fill(onFirst, { noun }),
          }
        : { text: next, textAtCross: nextAtCross };
    }
    const about = { noun, name: redrawn?.name ?? "" };
    if (kind === "point") {
      const { next, nextAtCross } = redrawn ? e.redraw.point : e.draw.point;
      return { text: fill(next, about), textAtCross: fill(nextAtCross, about) };
    }
    const { first, firstAtCross } = redrawn ? e.redraw[kind] : e.draw[kind];
    return { text: fill(first, about), textAtCross: fill(firstAtCross, about) };
  }

  const changed = draft.changes ?? NO_CHANGES;
  // An undo takes it away again.
  const newest = added && byId.get(added.id);
  const removed = removedId === undefined ? undefined : byId.get(removedId);
  /** It was the last change. After a reload of the page it may not be. */
  const canUndoRemoval =
    draft.canUndo &&
    (removedId !== startAt || (changed.removed === 1 && changed.added === 0));
  const nounOf = ({ obstacleType = "other" }: SiteShape) =>
    e.draw.noun[obstacleType];
  const mapUndo = {
    label: w.undo,
    onClick: () => {
      steps(undoChange)();
      map.current?.focus();
    },
  };
  /** What the map says: the step of a drawing, what was just done, or what can be done. */
  const message: SiteMapProps["message"] =
    selected && movedAt
      ? {
          text: fill(e.redraw.point.moving, { noun: nounOf(selected) }),
          icon: Info,
          busy: true,
        }
      : drawnType && kind
        ? { ...guide(drawnType, kind), icon: Info }
        : added && newest?.use === "obstacle"
          ? {
              text: fill(e.draw.added, { name: newest.name }),
              icon: Info,
              actions: [
                {
                  label: fill(e.draw.another, {
                    noun: e.draw.noun[added.as.type],
                  }),
                  onClick: () => add(added.as),
                  primary: true,
                },
              ],
              close: {
                label: e.hideMessage,
                onClose: () => setAdded(undefined),
              },
            }
          : solvedNow !== undefined && draft.canUndo
            ? {
                text: solvedNow,
                icon: Info,
                actions: [mapUndo],
                close: {
                  label: e.hideMessage,
                  onClose: () => setSolvedNow(undefined),
                },
              }
            : selected && canDrag && !knowsDrag
              ? {
                  text: fill(e.redraw.point.drag, { noun: nounOf(selected) }),
                  icon: Info,
                  close: {
                    label: e.hideMessage,
                    onClose: () => setKnowsDrag(true),
                  },
                }
              : {
                  text:
                    removed?.use === "left-out"
                      ? fill(e.removedMessage, { name: removed.name })
                      : undefined,
                  icon: Info,
                  actions: canUndoRemoval ? [mapUndo] : [],
                  close: {
                    label: e.hideMessage,
                    onClose: () => setRemovedId(undefined),
                  },
                };

  /** A removed obstacle is gone from the map. */
  const onMap = useMemo(
    () => shapes.filter(({ use }) => use !== "left-out"),
    [shapes],
  );
  /** Plots that were joined are part of another one. They were not removed, and do not come back alone. */
  const inList = useMemo(() => {
    const joined = new Set(
      draft.joinedPlots.flatMap(({ place, from }) =>
        from.filter((it) => it !== place).map(String),
      ),
    );
    return joined.size === 0
      ? shapes
      : shapes.filter(({ id }) => !joined.has(id));
  }, [shapes, draft.joinedPlots]);
  const hasCorners = count > 0;

  const nameAt = (place: number) =>
    nameOf(byId.get(String(place)), String(place));
  const ask = (which: { pair: string } | "first") =>
    leave(() => {
      select(undefined);
      setAsking(which);
    });
  const asked = askedOf(draft.overlaps, asking);
  const question = useOverlapQuestion({
    target: ref,
    draft,
    overlap: asked,
    shapes: onMap,
    nameOf: nameAt,
    change,
    pending,
    onBack: () => setAsking(undefined),
    onSolved: (said) => {
      setAsking(asked?.state === "to-solve" ? "first" : undefined);
      setSolvedNow(said);
    },
  });
  const screen = question?.screen;
  const about = question?.focus.join();
  useEffect(() => {
    if (screen && about) map.current?.zoomTo(about.split(","));
  }, [screen, about]);
  const toSolve = toSolveOf(draft.overlaps);
  const [first] = toSolve;

  return (
    <>
      <EditSite
        words={messages.site}
        className="h-full"
        project={project.name}
        revision={revision}
        onLeave={() =>
          leave(() => {
            const goBack = () => router.push(projectPath(project.id));
            // A draft with a change stays, so nothing has to be waited for.
            if (!draft.endsWhenLeft) return goBack();
            change(
              leaveEdit(
                (version) => discardImport({ ...ref, version }),
                goBack,
              ),
            );
          })
        }
        // While something is drawn, the last corner is what can be undone.
        onUndo={draft.canUndo && !hasCorners ? steps(undoChange) : undefined}
        onRedo={draft.canRedo && !hasCorners ? steps(redoChange) : undefined}
        onDiscard={() => setDiscarding(true)}
        shapes={inList}
        area={draft.areaOfPlots?.value}
        plotSetback={setbackShown(draft.plotSetback)}
        onPlotSetback={(distance) => {
          clearSaid();
          return change((version) =>
            givePlotSetback({
              ...ref,
              version,
              setback: givenSetback(distance),
            }),
          );
        }}
        buildable={buildable.panel}
        selectedId={selectedId}
        onSelect={(id) => leave(() => select(id))}
        types={types}
        limits={limits}
        adding={adding}
        onAdding={(next) => leave(() => add(next))}
        onRedraw={redraw}
        redrawing={redrawn !== undefined}
        onShow={(id) => map.current?.zoomTo([id])}
        onChange={describe}
        onRemove={(id) => {
          setSelectedId(undefined);
          move(id, removeObstacle, () => setRemovedId(id));
        }}
        onBringBack={(id) => move(id, bringBackObstacle)}
        changed={draft.changedByUser}
        reason={
          first && plural(toSolve.length, w.changes.reason["plots-overlap"])
        }
        overlap={
          first && {
            text:
              toSolve.length > 1
                ? fill(w.overlap.beforeSave.several, { count: toSolve.length })
                : fill(w.overlap.beforeSave.only, {
                    one: nameAt(first.places[0]),
                    other: nameAt(first.places[1]),
                  }),
            onSolve: () => ask("first"),
          }
        }
        solved={solvedGroups({
          draft,
          revision,
          nameOf: nameAt,
        })}
        onSolvedChange={(pair) => ask({ pair })}
        question={question && { id: question.screen, panel: question.panel }}
        onSave={() => leave(save)}
        saving={saving}
        pending={pending}
        map={
          <SiteMap
            {...legend}
            {...buildable.map}
            words={messages.site}
            className="h-full"
            mapRef={map}
            shapes={onMap}
            selectedIds={selectedId === undefined ? [] : [selectedId]}
            onSelectedIdsChange={(ids) => select(ids[0])}
            drawing={
              drawnType &&
              kind && {
                form: kind,
                obstacleType: drawnType,
                corners: kind === "point" ? points : drawn.corners,
                onCornersChange: (all) => {
                  if (saving) return;
                  if (kind !== "point") {
                    drawn.change(drawnType, kind, all);
                    return;
                  }
                  const at = all.at(-1);
                  if (!at) return;
                  if (!redrawn) place({ ...adding, type: drawnType }, at);
                  // A second click comes too late to change the first.
                  else if (!movedAt) moveTo(redrawn, at);
                },
                problem: drawn.problem === "crosses-itself",
                finish: drawn.finish,
                onFinish: () =>
                  redrawn
                    ? finishAgain(redrawn)
                    : finish({ ...adding, type: drawnType }, kind),
                onStop: () =>
                  leave(() => (redrawn ? redraw(undefined) : add(undefined))),
                circle: redrawn
                  ? redrawn.canopyWidth
                  : way?.starts.canopyWidth?.value,
                words: drawWords(kind, drawnType),
              }
            }
            movable={
              selected?.redrawable && selected.use === "obstacle" && !saving
                ? {
                    id: selected.id,
                    to: movedAt,
                    onMove: (at) => moveTo(selected, at),
                  }
                : undefined
            }
            announcement={said}
            tools={false}
            message={message}
            imagery={siteImagery}
            toasts={<ToastViewport within="map" />}
            {...(question && {
              ...question.map,
              onSelectedIdsChange: ignore,
              buildable: undefined,
            })}
          />
        }
      />
      <ChangeNotes changes={changes} />
      <DiscardDialog
        words={{
          ...e.discardDialog,
          body: fill(e.discardDialog.body, { revision }),
        }}
        open={discarding}
        onOpenChange={setDiscarding}
        pending={pending}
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

const ignore = () => undefined;

const NO_CHANGES: Omit<
  NonNullable<Review["now"]["import"]["changes"]>,
  "unchanged"
> = { added: 0, removed: 0, corrected: 0 };
