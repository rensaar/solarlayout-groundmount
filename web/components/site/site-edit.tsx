"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { ToastViewport } from "@rensaar/ui";
import { EditSite } from "@solarlayout/ui/site/edit-site";
import type { ShapeFacts } from "@solarlayout/ui/site/shape-details";
import { SiteMap, type SiteMapHandle } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import {
  descriptionOf,
  type Review,
  savedChanges,
} from "@/application/site/view";
import {
  bringBackObstacle,
  describeShape,
  discardImport,
  redoChange,
  removeObstacle,
  saveSiteEdit,
  undoChange,
} from "@/app/(app)/projects/site-actions";
import { notify } from "@/components/notices";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import { ChangeNotes, DiscardDialog } from "./review-notes";
import { useChanges } from "./use-changes";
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

/**
 * Edit site: a draft of the site's current revision, in which a person
 * removes obstacles, brings them back and changes names and facts. Nothing
 * changes on the site until they save.
 */
export function SiteEdit({
  project,
  review,
  revision,
  nextRevision,
  startAt,
}: {
  project: { id: string; name: string };
  review: Review;
  /** The revision that the draft started from. */
  revision: number;
  /** The revision that saving makes. */
  nextRevision: number;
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

  function move(
    id: string,
    step: typeof removeObstacle | typeof bringBackObstacle,
    done?: () => void,
  ) {
    if (moving.current.has(id)) return;
    moving.current.add(id);
    setRemovedId(undefined);
    change(
      async (version) => {
        const result = await step({ ...ref, version, place: Number(id) });
        if (!result.ok) moving.current.delete(id);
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
    change(async (version, draft) => {
      const step = await saveSiteEdit({ ...ref, version });
      if (!step.ok || !("revision" in step)) {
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
    setRemovedId(undefined);
    change((version) => step({ ...ref, version }));
  };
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
        onSelect={setSelectedId}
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
            onSelectedIdsChange={(ids) => setSelectedId(ids[0])}
            tools={false}
            message={{
              text:
                removed?.use === "left-out"
                  ? fill(e.removedMessage, { name: removed.name })
                  : undefined,
              icon: Trash2,
              closeLabel: e.hideMessage,
              onClose: () => setRemovedId(undefined),
            }}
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
