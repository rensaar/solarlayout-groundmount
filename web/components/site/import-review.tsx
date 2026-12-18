"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import {
  Button,
  ChoosingMatch,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ImportSummary,
  ReviewBar,
  ReviewLayout,
  ShapeDetails,
  ShapeList,
  Toast,
  ToastViewport,
  type ShapeFacts,
  type ShapeFilter,
} from "@rensaar/ui";
import {
  SiteMap,
  type MapPick,
  type MapPreview,
  type SiteMapHandle,
  type SiteShape,
} from "@rensaar/ui/map";
import { fill } from "@/application/projects/view";
import { pickTagOf, type PickTag } from "@/application/site/fixes";
import {
  descriptionOf,
  formatLength,
  type CurrentLand,
} from "@/application/site/view";
import type {
  DraftShape,
  MatchCandidate,
  Part,
  SiteImport,
} from "@/domain/site";
import {
  confirmImport,
  describeShape,
  discardImport,
  joinPoints,
  listedShapes,
  markShapes,
  confirmMatch,
  matchCandidates,
  type ReviewStep,
} from "@/app/(app)/projects/site-actions";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { hasProblems, ShapeProblems } from "./shape-problems";
import { siteLabels } from "./site-labels";

const r = messages.site.review;
const labels = siteLabels();
const words = messages.site.confirmImport;
const fixWords = messages.site.review.fix;

/** Choosing the shape that is a plot or obstacle of the current site. */
interface Choosing {
  land: string;
  candidates: MatchCandidate[];
}

const percent = new Intl.NumberFormat("en-IN", { style: "percent" });

/** The filters the list works out from the shapes' use; the rest are the backend's to find. */
const USE_FILTERS: readonly ShapeFilter[] = [
  "all",
  "unmarked",
  "plot",
  "obstacle",
  "left-out",
];

/**
 * The review of a draft, as the canvas's review artboards lay it out: the
 * bar, the shapes beside the map, and the details of the selection. Every
 * change goes to the backend, which decides it; the page then reads the
 * draft again. What stops the confirmation is the backend's answer too.
 */
export function ImportReview({
  projectId,
  draft,
  shapes,
  facts,
  parts,
  land,
  nextRevision,
}: {
  projectId: string;
  draft: SiteImport;
  shapes: SiteShape[];
  /** Each shape's facts, by its id. */
  facts: Record<string, DraftShape>;
  /** The parts of each boundary that crosses itself, by its id. */
  parts: Record<string, Part[]>;
  /** The plots and obstacles of the revision the draft started from, by ID. */
  land: Record<string, CurrentLand>;
  /** The revision that confirming makes. */
  nextRevision: number;
}) {
  const router = useRouter();
  const mapRef = useRef<SiteMapHandle>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<ShapeFilter>("all");
  const [filteredIds, setFilteredIds] = useState<string[]>();
  const [panel, setPanel] = useState("shapes");
  const [blocked, setBlocked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [preview, setPreview] = useState<MapPreview>();
  const [choosing, setChoosing] = useState<Choosing>();

  const byId = useMemo(
    () => new Map(shapes.map((it) => [it.id, it])),
    [shapes],
  );
  const selected = selectedIds.flatMap((id) => byId.get(id) ?? []);
  const toResolve = draft.readiness.blockers.reduce(
    (sum, it) => sum + it.count,
    0,
  );
  const ref = { projectId, importId: draft.id, version: draft.version };
  const file = draft.source.file?.name;
  const count =
    shapes.length === 1
      ? r.shapesOne
      : fill(r.shapesMany, { count: shapes.length });

  /** Sends changes 1 after another, each from the version the last one made, then reads the draft again. */
  function change(...steps: ((version: number) => Promise<ReviewStep>)[]) {
    startTransition(async () => {
      let version = draft.version;
      for (const step of steps) {
        const result = await step(version);
        if (!result.ok) {
          if ("message" in result) setFailure(result.message);
          break;
        }
        version = result.version;
      }
      router.refresh();
    });
  }

  function mark(ids: readonly string[], use: SiteShape["use"]) {
    if (use === "unmarked" || ids.length === 0) return;
    change((version) =>
      markShapes({ ...ref, version, places: ids.map(Number), mark: use }),
    );
  }

  function describe(facts: ShapeFacts) {
    if (facts.use !== undefined) return mark(selectedIds, facts.use);
    change(
      ...selected.map(
        (shape) => (version: number) =>
          describeShape({
            ...ref,
            version,
            place: Number(shape.id),
            ...descriptionOf(shape, facts),
          }),
      ),
    );
  }

  /** A new selection ends a preview. */
  function select(ids: string[]) {
    setPreview(undefined);
    setSelectedIds(ids);
  }

  function chooseMatch(landId: string) {
    setPreview(undefined);
    void matchCandidates({ importId: draft.id, landId }).then((candidates) =>
      setChoosing({ land: landId, candidates }),
    );
  }

  function pick(landId: string, id: string) {
    setChoosing(undefined);
    setSelectedIds([id]);
    change((version) =>
      confirmMatch({ ...ref, version, place: Number(id), id: landId }),
    );
  }

  const nameOf = (id: string) => byId.get(id)?.name ?? "";
  const current = choosing ? land[choosing.land] : undefined;
  const pickOnMap: MapPick | undefined = choosing && {
    prompt:
      labels["fix.choosingMatch.status"]?.({ name: current?.name ?? "" }) ?? "",
    current: current && {
      geometry: current.geometry,
      label: fill(fixWords.current, { name: current.name }),
    },
    canPick: (shape) =>
      choosing.candidates.some((it) => String(it.place) === shape.id),
    tagOf: (shape) => {
      const found = choosing.candidates.find(
        (it) => String(it.place) === shape.id,
      );
      const shown = facts[shape.id];
      return current && shown
        ? tagWords(pickTagOf(shown, current, found), shape.name, current.name)
        : shape.name;
    },
    onPick: (id) => pick(choosing.land, id),
    onCancel: () => setChoosing(undefined),
  };

  function narrow(next: ShapeFilter) {
    setFilter(next);
    setFilteredIds(undefined);
    if (USE_FILTERS.includes(next)) return;
    void listedShapes({ importId: draft.id, filter: next }).then(
      setFilteredIds,
    );
  }

  function confirm() {
    if (toResolve > 0) {
      setBlocked(true);
      setPanel("shapes");
      summaryRef.current?.focus();
      return;
    }
    setConfirming(true);
  }

  const bar = (
    <ReviewBar
      title={r.title}
      description={
        file
          ? fill(r.fromFile, { file, shapes: count })
          : fill(r.fromRevision, {
              revision: draft.source.editedFrom ?? "",
              shapes: count,
            })
      }
      onBack={() => router.push(projectPath(projectId))}
      toResolve={toResolve}
      onToResolve={() => {
        setPanel("shapes");
        narrow("to-resolve");
      }}
      secondary={{
        label: r.discard,
        menuLabel: r.discardMenu,
        onClick: () => setDiscarding(true),
      }}
      primary={{
        label: r.confirm,
        shortLabel: r.confirmShort,
        onClick: confirm,
      }}
    />
  );

  const list = (
    <ShapeList
      labels={labels}
      shapes={shapes}
      selectedIds={selectedIds}
      onSelectedIdsChange={(ids, many) => {
        select(ids);
        if (many) mapRef.current?.startSelecting();
      }}
      onShow={(id) => mapRef.current?.zoomTo([id])}
      onMark={mark}
      onJoin={(ids) =>
        change((version) =>
          joinPoints({ ...ref, version, places: ids.map(Number) }),
        )
      }
      filter={filter}
      onFilterChange={narrow}
      pick={pickOnMap}
      filteredIds={filteredIds}
      readiness={draft.readiness}
      title={r.shapesTab}
      summary={
        <ImportSummary
          labels={labels}
          ref={summaryRef}
          tabIndex={-1}
          shapes={shapes}
          readiness={draft.readiness}
          onFilter={narrow}
          compact
          blocked={blocked}
        />
      }
      className="h-full"
    />
  );

  const one = selected.length === 1 ? selected[0] : undefined;
  const shapeFacts = one ? facts[one.id] : undefined;
  const shapeParts = (one && parts[one.id]) ?? [];
  const problems = choosing ? (
    <ChoosingMatch
      labels={
        current?.kind === "area"
          ? labels
          : {
              ...labels,
              "fix.choosingMatch.body": ({ name }) =>
                fill(fixWords.choosingNear, { name }),
            }
      }
      current={current?.name ?? ""}
      onCancel={() => setChoosing(undefined)}
    />
  ) : one && shapeFacts && hasProblems(shapeFacts, shapeParts) ? (
    <ShapeProblems
      shape={one}
      facts={shapeFacts}
      parts={shapeParts}
      land={land}
      nameOf={nameOf}
      draft={ref}
      onShow={() => mapRef.current?.zoomTo([one.id])}
      onLeaveOut={() => mark([one.id], "left-out")}
      onMark={(use) => mark([one.id], use)}
      onPreview={setPreview}
      onChooseMatch={chooseMatch}
      onChangePoints={(points) => {
        // The joined plot is left out, and its points are selected to choose again.
        mark([one.id], "left-out");
        setSelectedIds(points);
        mapRef.current?.startSelecting();
      }}
      change={change}
    />
  ) : undefined;

  return (
    <>
      <ReviewLayout
        labels={labels}
        className="h-full"
        aria-busy={pending}
        bar={bar}
        map={
          <SiteMap
            labels={labels}
            className="h-full"
            mapRef={mapRef}
            shapes={shapes}
            selectedIds={selectedIds}
            onSelectedIdsChange={select}
            onMark={(use) => mark(selectedIds, use)}
            imagery={siteImagery}
            preview={preview}
            pick={pickOnMap}
            toasts={<ToastViewport within="map" />}
          />
        }
        panels={[
          {
            id: "shapes",
            label: r.shapesTab,
            count: shapes.length,
            content: list,
          },
        ]}
        panel={panel}
        onPanelChange={setPanel}
        details={
          <ShapeDetails
            labels={labels}
            shapes={selected}
            onChange={describe}
            onShow={() => mapRef.current?.zoomTo(selectedIds)}
            problems={problems}
            onlyLeaveOut={shapeFacts?.defects.some(
              (it) => it.kind === "other" && it.state === "open",
            )}
          />
        }
        detailsOpen={selected.length > 0}
        onDetailsClose={() => setSelectedIds([])}
        tabsLabel={r.panels}
      />

      <Toast
        tone="danger"
        open={failure !== undefined}
        onOpenChange={(open) => {
          if (!open) setFailure(undefined);
        }}
        description={failure}
        dismissLabel={messages.states.close}
      >
        {r.failed}
      </Toast>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader closeLabel={messages.states.close}>
            <DialogTitle>{words.title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>
              {labels["confirmImport.body"]?.({
                revision: nextRevision,
                file: file ?? "",
              })}
            </DialogDescription>
            <p>{words.revisionNote}</p>
          </DialogBody>
          <DialogActions>
            <Button onClick={() => setConfirming(false)}>{words.cancel}</Button>
            <Button
              variant="primary"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await confirmImport(ref);
                  // A confirmed draft opens the site; only a refusal comes back.
                  setConfirming(false);
                  if (result.ok) return;
                  if ("blockers" in result) setBlocked(true);
                  else setFailure(result.message);
                  router.refresh();
                })
              }
            >
              {words.confirm}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>

      <Dialog open={discarding} onOpenChange={setDiscarding}>
        <DialogContent>
          <DialogHeader closeLabel={messages.states.close}>
            <DialogTitle>{r.discardDialog.title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{r.discardDialog.body}</DialogDescription>
          </DialogBody>
          <DialogActions>
            <Button onClick={() => setDiscarding(false)}>
              {r.discardDialog.cancel}
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await discardImport(ref);
                  setDiscarding(false);
                  if (!result.ok && "message" in result)
                    setFailure(result.message);
                  router.refresh();
                })
              }
            >
              {r.discardDialog.action}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}

// A shape's tag while another is chosen: its figure, or why it cannot be chosen.
function tagWords(tag: PickTag, name: string, current: string): string {
  switch (tag.cause) {
    case "overlap":
      return fill(fixWords.candidate, {
        name,
        figure: percent.format(tag.overlap),
      });
    case "distance":
      return fill(fixWords.candidate, {
        name,
        figure: formatLength({ value: tag.distance, unit: "m" }),
      });
    case "kind":
      return tag.wanted === "plot"
        ? fill(fixWords.pointNotPlot, { name })
        : fill(fixWords.otherKind, {
            name,
            kind: fixWords.kinds[tag.kind],
            current,
            wanted: fixWords.kinds[tag.wanted],
          });
    case "joined":
      return fill(fixWords.joinedNotObstacle, { name });
    case "no-overlap":
      return fill(fixWords.noOverlap, { name, current });
    case "too-far":
      return fill(fixWords.tooFar, { name, current });
  }
}
