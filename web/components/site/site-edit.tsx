"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Info, Trash2 } from "lucide-react";
import { ToastViewport } from "@rensaar/ui";
import type { MapPosition } from "@solarlayout/ui/map-base";
import { type Adding, EditSite } from "@solarlayout/ui/site/edit-site";
import type { ShapeFacts } from "@solarlayout/ui/site/shape-details";
import {
  SiteMap,
  type SiteMapHandle,
  type SiteMapProps,
} from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import {
  descriptionOf,
  type Review,
  savedChanges,
} from "@/application/site/view";
import {
  addObstacle,
  bringBackObstacle,
  describeShape,
  discardImport,
  redoChange,
  removeObstacle,
  saveSiteEdit,
  undoChange,
} from "@/components/site/actions";
import { notify } from "@/components/notices";
import { drawnGeometry } from "@/application/site/drawing";
import { useLeaving, useUnsaved } from "@/components/leaving";
import type {
  ObstacleType,
  ObstacleTypeToDraw,
  ShapeKind,
} from "@/domain/site";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { ChangeNotes, DiscardDialog } from "./review-notes";
import { useChanges } from "./use-changes";
import { useDrawnShape } from "./use-drawn-shape";
import { useGuideClosed } from "./use-guide-closed";
import { useReview } from "./use-review";

const e = messages.site.edit;

/** The map's words, in which a shape that is left out is a removed obstacle. */
const MAP_WORDS = {
  ...messages.site,
  map: {
    ...messages.site.map,
    layers: { ...messages.site.map.layers, leftOut: e.removedLayer },
    say: {
      ...messages.site.map.say,
      use: { ...messages.site.map.say.use, "left-out": e.removedSaid },
    },
  },
  legend: {
    ...messages.site.legend,
    use: { ...messages.site.legend.use, "left-out": e.removed },
  },
};

/** The words for drawing each form. A point is placed at once, so it has nothing to finish or remove. */
const drawWords = (kind: ShapeKind) => {
  const { label, place, stop } = e.draw;
  if (kind === "point") return { label, place, stop };
  const { finish, removeLast } = e.draw[kind];
  return { label, place, stop, finish, removeLast };
};

/** From this many corners on, the person is asked before the drawing is lost. */
const ASKS_FROM = 3;

/** What a type is called in the sentence for the next step: a type without a sentence of its own has the one for any obstacle. */
const pointWords = (
  words: Record<"other", string> & Partial<Record<ObstacleType, string>>,
  type: ObstacleType,
) => words[type] ?? words.other;

/** A point that the person placed, until its answer is here. */
interface Waiting {
  type: ObstacleType;
  at: MapPosition;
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
  nextRevision,
  obstacleTypes,
  startAt,
}: {
  project: { id: string; name: string };
  review: Review;
  /** The revision that the draft started from. */
  revision: number;
  /** The revision that saving makes. */
  nextRevision: number;
  /** Each obstacle type with its ways to draw, in the order to list them. */
  obstacleTypes: ObstacleTypeToDraw[];
  /** The plot or obstacle that the person chose on the site, by its place. */
  startAt?: string;
}) {
  const { draft, shapes, byId, shapeNow, takesNow, reread } = useReview(review);
  const changes = useChanges(draft, reread);
  const { change, pending } = changes;
  const router = useRouter();
  const map = useRef<SiteMapHandle>(null);
  // What was chosen is open, or it was removed on the way here.
  const chosen = startAt === undefined ? undefined : byId.get(startAt);
  const wasRemoved = chosen?.use === "left-out";
  const [selectedId, setSelectedId] = useState(
    wasRemoved ? undefined : chosen?.id,
  );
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
  const [waiting, setWaiting] = useState<readonly Waiting[]>([]);
  /** The point placed last in this drawing, while nothing took it away again. */
  const last = useRef<Waiting>(undefined);
  /** The last one that was added since the person began. */
  const [addedId, setAddedId] = useState<string>();
  const [guideClosed, setGuideClosed] = useGuideClosed();
  /** The line that was drawn last, while its voltage is asked. */
  const [askedId, setAskedId] = useState<string>();
  const drawn = useDrawnShape();
  const drawnType = adding?.type;
  const isDrawing = drawnType !== undefined;
  const waysOf = (type: ObstacleType) =>
    obstacleTypes.find((it) => it.type === type)?.waysToDraw ?? [];
  const way =
    drawnType &&
    (waysOf(drawnType).find(({ kind }) => kind === adding?.form) ??
      waysOf(drawnType)[0]);
  const kind = way?.kind;
  const { leave } = useLeaving();
  useUnsaved(
    drawn.corners.length >= ASKS_FROM && !drawn.isSent
      ? e.draw.leave
      : undefined,
    drawn.clear,
  );
  // The next step is on the map. Someone with a keyboard has the cross there.
  useEffect(() => {
    if (isDrawing) map.current?.focus();
  }, [isDrawing]);

  function add(next: Adding | undefined) {
    if (next?.type === undefined) last.current = undefined;
    drawn.clear();
    setAdding(next);
    // The details of the last one make room.
    if (next) setSelectedId(undefined);
    setAskedId(undefined);
    setAddedId(undefined);
    setRemovedId(undefined);
  }

  function select(id: string | undefined) {
    if (id !== undefined) {
      drawn.clear();
      setAdding(undefined);
      last.current = undefined;
    }
    setAskedId(undefined);
    setSelectedId(id);
  }

  function place(point: Waiting) {
    // What comes after the save would be lost.
    if (saving) return;
    // The cross stays on what it placed until the map moves.
    const [lng, lat] = last.current?.at ?? [];
    if (point.at[0] === lng && point.at[1] === lat) return;
    last.current = point;
    // At once: the next click may be on its way.
    setWaiting((all) => [...all, point]);
    const answered = () =>
      setWaiting((all) => all.filter((it) => it !== point));
    let added: number | undefined;
    change(
      async (version) => {
        const { type, at } = point;
        const result = await addObstacle({
          ...ref,
          version,
          type,
          geometry: drawnGeometry("point", [at]),
        });
        if (result?.ok) added = result.place;
        else {
          answered();
          if (last.current === point) last.current = undefined;
        }
        return result;
      },
      () => {
        answered();
        setAddedId(String(added));
      },
    );
  }

  /** Adds the line or the area. It stays on the map as it was drawn until the draft has it. */
  function finish(type: ObstacleType, kind: ShapeKind) {
    const [first, ...others] = drawn.corners;
    if (saving || drawn.isSent || first === undefined) return;
    const shape = drawn.send();
    let place: number | undefined;
    let addedBefore = 0;
    change(
      async (version, before) => {
        addedBefore = before.changes?.added ?? 0;
        const result = await addObstacle({
          ...ref,
          version,
          type,
          geometry: drawnGeometry(kind, [first, ...others]),
        });
        if (result?.ok) place = result.place;
        else if (result) shape.failed();
        return result;
      },
      () => {
        const isShown = shape.isShown();
        shape.added();
        // The person may have gone on to something else.
        if (!isShown || place === undefined) return;
        const id = String(place);
        if (takesNow(place, "line-voltage")) {
          setAdding(undefined);
          setSelectedId(id);
          setAskedId(id);
        } else setAddedId(id);
      },
      // The draft says whether it was added.
      (draft) =>
        (draft.changes?.added ?? 0) > addedBefore
          ? shape.added()
          : shape.failed(),
    );
  }

  const placed = useMemo(
    () => waiting.filter((it) => it.type === drawnType).map((it) => it.at),
    [waiting, drawnType],
  );

  function move(
    id: string,
    step: typeof removeObstacle | typeof bringBackObstacle,
    done?: () => void,
  ) {
    if (moving.current.has(id)) return;
    moving.current.add(id);
    last.current = undefined;
    setRemovedId(undefined);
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

  function describe(facts: ShapeFacts) {
    const shape = selectedId === undefined ? undefined : byId.get(selectedId);
    if (shape === undefined) return;
    change((version) =>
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
    last.current = undefined;
    setRemovedId(undefined);
    change((version) => step({ ...ref, version }));
  };
  const types = useMemo(
    () =>
      obstacleTypes.map(({ type, waysToDraw }) => ({
        type,
        forms: waysToDraw.map(({ kind }) => kind),
      })),
    [obstacleTypes],
  );
  const asked = askedId === undefined ? undefined : byId.get(askedId);

  /** What the person can do next, with a mouse and with the cross. */
  function guide(): Pick<
    NonNullable<SiteMapProps["message"]>,
    "text" | "textAtCross" | "problem"
  > {
    const { choose, point, voltage } = e.draw;
    if (asked?.use === "obstacle")
      return {
        text:
          asked.voltage === undefined
            ? fill(voltage.ask, { name: asked.name })
            : fill(voltage.given, { voltage: asked.voltage }),
      };
    if (drawnType === undefined || kind === undefined) return { text: choose };
    if (kind !== "point" && drawn.corners.length > 0) {
      const words = e.draw[kind];
      if (drawn.problem === "crosses-itself")
        return { text: e.draw.area.crossesItself, problem: true };
      return drawn.finish !== undefined &&
        drawn.problem !== "closing-line-crosses"
        ? { text: words.nextOrFinish, textAtCross: words.placeOrFinish }
        : { text: words.next, textAtCross: words.nextAtCross };
    }
    // An undo takes it away again.
    const added = addedId === undefined ? undefined : byId.get(addedId);
    if (added?.use === "obstacle") {
      const words = e.draw[kind];
      return {
        text: fill(words.added, { name: added.name }),
        textAtCross: fill(words.addedAtCross, { name: added.name }),
      };
    }
    if (kind === "point")
      return {
        text: pointWords(point.next, drawnType),
        textAtCross: pointWords(point.nextAtCross, drawnType),
      };
    const words = e.draw[kind];
    return { text: words.first, textAtCross: words.firstAtCross };
  }

  const hasCorners = drawn.corners.length > 0;
  const removed = removedId === undefined ? undefined : byId.get(removedId);
  const { added, removed: gone, corrected } = draft.changes ?? NO_CHANGES;

  return (
    <>
      <EditSite
        words={messages.site}
        className="h-full"
        project={project.name}
        revision={revision}
        onLeave={() => leave(() => router.push(projectPath(project.id)))}
        // While something is drawn, the last corner is what can be undone.
        onUndo={draft.canUndo && !hasCorners ? steps(undoChange) : undefined}
        onRedo={draft.canRedo && !hasCorners ? steps(redoChange) : undefined}
        onDiscard={() => setDiscarding(true)}
        shapes={shapes}
        selectedId={selectedId}
        onSelect={(id) => leave(() => select(id))}
        types={types}
        adding={adding}
        onAdding={(next) => leave(() => add(next))}
        asks={asked !== undefined}
        onShow={(id) => map.current?.zoomTo([id])}
        onChange={describe}
        onRemove={(id) => {
          setSelectedId(undefined);
          move(id, removeObstacle, () => setRemovedId(id));
        }}
        onBringBack={(id) => move(id, bringBackObstacle)}
        changes={added + gone + corrected}
        nextRevision={nextRevision}
        onSave={() => leave(save)}
        saving={saving}
        pending={pending}
        map={
          <SiteMap
            words={MAP_WORDS}
            className="h-full"
            mapRef={map}
            shapes={shapes}
            selectedIds={selectedId === undefined ? [] : [selectedId]}
            onSelectedIdsChange={(ids) => select(ids[0])}
            drawing={
              drawnType &&
              kind && {
                form: kind,
                obstacleType: drawnType,
                corners: kind === "point" ? placed : drawn.corners,
                onCornersChange: (all) => {
                  if (saving) return;
                  if (kind !== "point") {
                    setAddedId(undefined);
                    drawn.change(drawnType, kind, all);
                    return;
                  }
                  const at = all.at(-1);
                  if (at) place({ type: drawnType, at });
                },
                problem: drawn.problem === "crosses-itself",
                finish: drawn.finish,
                onFinish: () => finish(drawnType, kind),
                onStop: () => leave(() => add(undefined)),
                circle: way.starts.canopyWidth?.value,
                words: drawWords(kind),
              }
            }
            tools={false}
            message={
              adding || asked
                ? {
                    ...guide(),
                    icon: Info,
                    closeLabel: e.hideMessage,
                    onClose: () => setGuideClosed(true),
                    closed: guideClosed
                      ? {
                          showLabel: e.showMessage,
                          onShow: () => setGuideClosed(false),
                        }
                      : undefined,
                  }
                : {
                    text:
                      removed?.use === "left-out"
                        ? fill(e.removedMessage, { name: removed.name })
                        : undefined,
                    icon: Trash2,
                    closeLabel: e.hideMessage,
                    onClose: () => setRemovedId(undefined),
                  }
            }
            imagery={siteImagery}
            toasts={<ToastViewport within="map" />}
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

const NO_CHANGES = { added: 0, removed: 0, corrected: 0 };
