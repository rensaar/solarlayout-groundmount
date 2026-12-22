"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ToastViewport } from "@rensaar/ui";
import {
  ConfirmImportDialog,
  ImportSummary,
} from "@solarlayout/ui/site/import-summary";
import { ReviewBar, ReviewLayout } from "@solarlayout/ui/site/review-layout";
import {
  ShapeDetails,
  type ShapeFacts,
} from "@solarlayout/ui/site/shape-details";
import { ShapeList, type ShapeFilter } from "@solarlayout/ui/site/shape-list";
import { SiteMap, type SiteMapHandle } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { descriptionOf, type Review } from "@/application/site/view";
import {
  confirmImport,
  describeShape,
  discardImport,
  listedShapes,
} from "@/app/(app)/projects/site-actions";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { ChangeNotes, DiscardDialog } from "./review-notes";
import { useChanges } from "./use-changes";
import { useReview } from "./use-review";

const r = messages.site.review;

/** The filters the list works out from the shapes' use; the rest are the backend's to find. */
const USE_FILTERS: readonly ShapeFilter[] = [
  "all",
  "unmarked",
  "plot",
  "obstacle",
  "left-out",
];

/**
 * A draft of the site's current revision, in which only names and obstacle
 * facts change: the shapes beside the map, and the details of the selection.
 */
export function FactsReview({
  projectId,
  review,
}: {
  projectId: string;
  review: Review;
}) {
  const { draft, shapes, shapeNow, reread } = useReview(review);
  const changes = useChanges(draft.version, reread);
  const { change, pending } = changes;
  const router = useRouter();
  const mapRef = useRef<SiteMapHandle>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<ShapeFilter>("all");
  const [filteredIds, setFilteredIds] = useState<string[]>();
  const [blocked, setBlocked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // The backend finds the shapes behind a filter, again after each change.
  useEffect(() => {
    if (USE_FILTERS.includes(filter)) return;
    let latest = true;
    void listedShapes({ importId: draft.id, filter }).then((ids) => {
      if (latest) setFilteredIds(ids);
    });
    return () => {
      latest = false;
    };
  }, [draft.id, draft.version, filter]);

  const selected = useMemo(() => {
    const ids = new Set(selectedIds);
    return shapes.filter((it) => ids.has(it.id));
  }, [selectedIds, shapes]);
  const { blockers } = draft.readiness;
  const toResolve = blockers.reduce((sum, it) => sum + it.count, 0);
  const ref = { projectId, importId: draft.id };
  const count = plural(shapes.length, messages.site.summary.count.shapes);

  function describe(facts: ShapeFacts) {
    for (const shape of selected)
      change((version) =>
        describeShape({
          ...ref,
          version,
          place: Number(shape.id),
          ...descriptionOf(shapeNow(shape), facts),
        }),
      );
  }

  function narrow(next: ShapeFilter) {
    if (next === filter) return;
    setFilter(next);
    setFilteredIds(undefined);
  }

  /** Moves to the summary, which says what stops the confirmation. */
  function showBlocked() {
    flushSync(() => setBlocked(true));
    summaryRef.current?.focus();
  }

  return (
    <>
      <ReviewLayout
        words={messages.site}
        className="h-full"
        aria-busy={pending}
        bar={
          <ReviewBar
            words={messages.site}
            title={r.title}
            description={fill(r.fromRevision, {
              revision: draft.source.editedFrom ?? "",
              shapes: count,
            })}
            onBack={() => router.push(projectPath(projectId))}
            backLabel={r.back}
            toResolve={toResolve}
            onToResolve={() => {
              // A draft that is out of date can only be discarded.
              if (blockers.some((it) => it.kind === "out-of-date"))
                showBlocked();
              else narrow("to-resolve");
            }}
            secondary={{
              label: r.discard,
              menuLabel: r.discardMenu,
              onClick: () => setDiscarding(true),
            }}
            primary={{
              label: r.confirm,
              shortLabel: r.confirmShort,
              onClick: () => {
                if (toResolve > 0) showBlocked();
                else setConfirming(true);
              },
            }}
          />
        }
        map={
          <SiteMap
            words={messages.site}
            className="h-full"
            mapRef={mapRef}
            shapes={shapes}
            selectedIds={selectedIds}
            onSelectedIdsChange={setSelectedIds}
            tools={false}
            imagery={siteImagery}
            toasts={<ToastViewport within="map" />}
          />
        }
        panels={[
          {
            id: "shapes",
            label: r.shapesTab,
            count: shapes.length,
            content: (
              <ShapeList
                words={messages.site}
                shapes={shapes}
                selectedIds={selectedIds}
                onSelectedIdsChange={setSelectedIds}
                onShow={(id) => mapRef.current?.zoomTo([id])}
                filter={filter}
                onFilterChange={narrow}
                filteredIds={filteredIds}
                readiness={draft.readiness}
                title={r.shapesTab}
                summary={
                  <ImportSummary
                    words={messages.site}
                    ref={summaryRef}
                    shapes={shapes}
                    readiness={draft.readiness}
                    onFilter={narrow}
                    compact
                    blocked={blocked}
                    onDiscard={() => setDiscarding(true)}
                  />
                }
                className="h-full"
              />
            ),
          },
        ]}
        details={
          <ShapeDetails
            words={messages.site}
            shapes={selected}
            onChange={describe}
            onShow={() => mapRef.current?.zoomTo(selectedIds)}
            // Each shape stays what it is: only its name and facts change.
            marks={[]}
          />
        }
        detailsOpen={selected.length > 0}
        onDetailsClose={() => setSelectedIds([])}
      />
      <ChangeNotes changes={changes} />

      {draft.nextRevision === undefined ? null : (
        <ConfirmImportDialog
          words={messages.site}
          open={confirming}
          onOpenChange={setConfirming}
          revision={draft.nextRevision}
          readiness={draft.readiness}
          onConfirm={() => {
            setConfirming(false);
            // A confirmed draft opens the site; only a refusal comes back.
            change(async (version) => {
              const step = await confirmImport({ ...ref, version });
              if (!step.ok && "blockers" in step) setBlocked(true);
              return step;
            });
          }}
        />
      )}
      <DiscardDialog
        words={{ ...r.discardDialog, keep: r.discardDialog.cancel }}
        open={discarding}
        onOpenChange={setDiscarding}
        pending={pending}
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
