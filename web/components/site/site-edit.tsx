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

/** The forms that a person can draw here. */
const DRAWN: readonly ShapeKind[] = ["point"];

const DRAW_WORDS = {
  label: e.draw.label,
  place: e.draw.place,
  stop: e.draw.stop,
};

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
  const { draft, shapes, byId, shapeNow, reread } = useReview(review);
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
  const drawnType = adding?.type;
  const isDrawing = drawnType !== undefined;
  // The next step is on the map. Someone with a keyboard has the cross there.
  useEffect(() => {
    if (isDrawing) map.current?.focus();
  }, [isDrawing]);

  function add(next: Adding | undefined) {
    if (next?.type === undefined) last.current = undefined;
    setAdding(next);
    setAddedId(undefined);
    setRemovedId(undefined);
  }

  function select(id: string | undefined) {
    if (id !== undefined) {
      setAdding(undefined);
      last.current = undefined;
    }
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
          geometry: { type: "Point", coordinates: [at[0], at[1]] },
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

  const corners = useMemo(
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
  const waysOf = ({ waysToDraw }: ObstacleTypeToDraw) =>
    waysToDraw.filter(({ kind }) => DRAWN.includes(kind));
  const types = obstacleTypes
    .filter((it) => waysOf(it).length > 0)
    .map(({ type }) => type);
  const pointStarts = (type: ObstacleType) =>
    obstacleTypes
      .find((it) => it.type === type)
      ?.waysToDraw.find(({ kind }) => kind === "point")?.starts;

  /** What the person can do next, with a mouse and with the cross. */
  function guide(): Pick<
    NonNullable<SiteMapProps["message"]>,
    "text" | "textAtCross"
  > {
    const { choose, point } = e.draw;
    if (drawnType === undefined) return { text: choose };
    // An undo takes it away again.
    const added = addedId === undefined ? undefined : byId.get(addedId);
    if (added?.use !== "obstacle")
      return {
        text: pointWords(point.next, drawnType),
        textAtCross: pointWords(point.nextAtCross, drawnType),
      };
    return {
      text: fill(point.added, { name: added.name }),
      textAtCross: fill(point.addedAtCross, { name: added.name }),
    };
  }

  const removed = removedId === undefined ? undefined : byId.get(removedId);
  const { added, removed: gone, corrected } = draft.changes ?? NO_CHANGES;

  return (
    <>
      <EditSite
        words={messages.site}
        className="h-full"
        project={project.name}
        revision={revision}
        onLeave={() => router.push(projectPath(project.id))}
        onUndo={draft.canUndo ? steps(undoChange) : undefined}
        onRedo={draft.canRedo ? steps(redoChange) : undefined}
        onDiscard={() => setDiscarding(true)}
        shapes={shapes}
        selectedId={selectedId}
        onSelect={select}
        types={types}
        adding={adding}
        onAdding={add}
        onShow={(id) => map.current?.zoomTo([id])}
        onChange={describe}
        onRemove={(id) => {
          setSelectedId(undefined);
          move(id, removeObstacle, () => setRemovedId(id));
        }}
        onBringBack={(id) => move(id, bringBackObstacle)}
        changes={added + gone + corrected}
        nextRevision={nextRevision}
        onSave={save}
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
              drawnType && {
                form: "point",
                obstacleType: drawnType,
                corners,
                onCornersChange: (all) => {
                  const at = all.at(-1);
                  if (at) place({ type: drawnType, at });
                },
                onFinish: () => undefined,
                onStop: () => add(undefined),
                circle: pointStarts(drawnType)?.canopyWidth?.value,
                words: DRAW_WORDS,
              }
            }
            tools={false}
            message={
              adding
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
