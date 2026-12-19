"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Toast,
  ToastViewport,
} from "@rensaar/ui";
import {
  SiteMap,
  type SiteMapHandle,
  type SiteMapPick,
  type SiteMapPreview,
  type SiteMapView,
  type SiteShape,
  type SweptArea,
} from "@solarlayout/ui/site/site-map";
import {
  ConfirmImportDialog,
  ImportSummary,
} from "@solarlayout/ui/site/import-summary";
import { ReviewBar, ReviewLayout } from "@solarlayout/ui/site/review-layout";
import {
  ChoosingMatch,
  ShapeDetails,
  type ShapeFacts,
  type ShapeMarkOff,
} from "@solarlayout/ui/site/shape-details";
import { ShapeList, type ShapeFilter } from "@solarlayout/ui/site/shape-list";
import {
  outlineName,
  SuggestedOutlines,
} from "@solarlayout/ui/site/suggested-outlines";
import { fill, plural } from "@/application/projects/view";
import { pickTagOf, resolvedIn, type PickTag } from "@/application/site/fixes";
import { selectionOf, type Swept } from "@/application/site/selection";
import { removedIds, withChanges } from "@/application/site/shapes";
import {
  descriptionOf,
  formatArea,
  formatLength,
  type CurrentLand,
} from "@/application/site/view";
import type {
  DraftShape,
  MarkOff,
  SiteChange,
  MatchCandidates,
  ShapeKind,
  Part,
  PassedOver,
  SiteImport,
  SuggestedOutline,
} from "@/domain/site";
import {
  acceptOutlines,
  confirmImport,
  describeShape,
  discardImport,
  joinPoints,
  leaveOutRest,
  listedShapes,
  markShapes,
  confirmMatch,
  matchCandidates,
  type ReviewStep,
  shapesInMapArea,
} from "@/app/(app)/projects/site-actions";
import { siteImagery } from "@/lib/imagery";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { hasProblems, ShapeProblems } from "./shape-problems";

const r = messages.site.review;
const fixWords = messages.site.review.fix;

/**
 * The catalog's words for why Plot or Obstacle is off. A shape that can only
 * be left out has its own line, so only-left-out needs none.
 */
const MARK_OFF_WORDS = {
  "point-not-plot": "pointNotPlot",
  "joined-not-obstacle": "joinedPointsPlotOnly",
} as const satisfies Partial<Record<MarkOff["cause"], ShapeMarkOff>>;

function markOffOf(marksOff: MarkOff[]): ShapeMarkOff | undefined {
  const cause = marksOff[0]?.cause;
  return cause && cause !== "only-left-out" ? MARK_OFF_WORDS[cause] : undefined;
}

/** Choosing the shape that is a plot or obstacle of the current site. */
interface Choosing {
  land: string;
  choices: MatchCandidates;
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
  changes,
  outlines,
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
  /** What confirming does to each plot and obstacle. Empty for a project with no site. */
  changes: SiteChange[];
  /** The outlines that may be the site's boundary, largest first. */
  outlines: SuggestedOutline[];
  /** The revision that confirming makes. */
}) {
  const router = useRouter();
  const mapRef = useRef<SiteMapHandle>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<ShapeFilter>("all");
  const [filteredIds, setFilteredIds] = useState<string[]>();
  /** The plot that the inside-plot filter is about, by its id. */
  const [insideId, setInsideId] = useState<string>();
  const swept = useRef<Swept>(undefined);
  const sweeps = useRef(0);
  const [chosen, setChosen] = useState<number[]>([]);
  /** The outline last shown on the map. */
  const [shownOutline, setShownOutline] = useState<number>();
  const [passedOver, setPassedOver] = useState<PassedOver[]>();
  // A boundary still to accept is the first thing to look at.
  const [panel, setPanel] = useState(
    outlines.some((it) => !it.accepted) ? "outlines" : "shapes",
  );
  const [blocked, setBlocked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [preview, setPreview] = useState<SiteMapPreview>();
  const [choosing, setChoosing] = useState<Choosing>();
  const [view, setView] = useState<SiteMapView>("use");
  // Against a current site, the map's Changes view shows what confirming
  // does, removed plots and obstacles included.
  const againstSite = draft.startedFrom !== undefined;
  // Show on the map for the removed ones: they are drawn only in the Changes
  // view, so the map fits them once that view has them.
  const fitRemoved = useRef(false);
  const showRemoved = () => {
    if (view === "changes") mapRef.current?.zoomTo(removedIds(changes));
    else {
      fitRemoved.current = true;
      setView("changes");
    }
  };
  const mapShapes = useMemo(
    () => (view === "changes" ? withChanges(shapes, changes, land) : shapes),
    [view, shapes, changes, land],
  );

  useEffect(() => {
    if (view !== "changes" || !fitRemoved.current) return;
    fitRemoved.current = false;
    mapRef.current?.zoomTo(removedIds(changes));
  }, [view, mapShapes, changes]);

  // The backend finds the shapes behind a filter, again after each change to
  // the draft: an answered match is no longer 1 to answer.
  useEffect(() => {
    if (USE_FILTERS.includes(filter)) return;
    let latest = true;
    void listedShapes({
      importId: draft.id,
      filter,
      ...(filter === "inside-plot" ? { insidePlot: Number(insideId) } : {}),
    }).then((ids) => {
      if (latest) setFilteredIds(ids);
    });
    return () => {
      latest = false;
    };
  }, [draft.id, draft.version, filter, insideId]);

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
        if (result.passedOver?.length) setPassedOver(result.passedOver);
      }
      router.refresh();
    });
  }

  function mark(ids: readonly string[], use: SiteShape["use"]) {
    if (use === "unmarked" || ids.length === 0) return;
    change((version) =>
      markShapes({
        ...ref,
        version,
        selection: selectionOf(ids, shapes, draft.version, swept.current),
        mark: use,
      }),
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

  /** A new selection ends a preview. A removed plot or obstacle has no shape in the file to select. */
  function select(ids: string[]) {
    setPreview(undefined);
    setSelectedIds(ids.filter((id) => byId.has(id)));
  }

  /** Selects what the backend finds in a map area: the shapes wholly inside it. */
  function sweep(area: SweptArea, how: "only" | "add" | "remove") {
    sweeps.current += 1;
    const turn = sweeps.current;
    startTransition(async () => {
      const ids = await shapesInMapArea({ importId: draft.id, area });
      // A later area was drawn while this one was on its way.
      if (turn !== sweeps.current) return;
      const found = new Set(ids);
      setPreview(undefined);
      if (how === "only") swept.current = { area, ids, version: draft.version };
      setSelectedIds((now) => {
        if (how === "only") return ids;
        const others = now.filter((id) => !found.has(id));
        return how === "add" ? [...others, ...ids] : others;
      });
    });
  }

  function chooseMatch(landId: string) {
    setPreview(undefined);
    void matchCandidates({ importId: draft.id, landId }).then((choices) =>
      setChoosing({ land: landId, choices }),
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
  const pickOnMap: SiteMapPick | undefined = choosing && {
    prompt: fill(messages.site.fix.choosingMatch.status, {
      name: current?.name ?? "",
    }),
    current: current && {
      geometry: current.geometry,
      label: fill(fixWords.current, { name: current.name }),
    },
    canPick: (shape) =>
      choosing.choices.candidates.some((it) => String(it.place) === shape.id),
    tagOf: (shape) => {
      const shown = facts[shape.id];
      const tag = shown && pickTagOf(shown, choosing.land, choosing.choices);
      return current && shown && tag
        ? tagWords(tag, shape.name, shown.kind, current, land)
        : shape.name;
    },
    onPick: (id) => pick(choosing.land, id),
    onCancel: () => setChoosing(undefined),
  };

  function narrow(next: ShapeFilter, plotId?: string) {
    if (next === filter && plotId === insideId) return;
    setFilter(next);
    setInsideId(plotId);
    setFilteredIds(undefined);
  }

  /** Moves to the summary, which says what stops the confirmation. */
  function showBlocked() {
    // The summary takes the focus only once its panel is shown.
    flushSync(() => {
      setBlocked(true);
      setPanel("shapes");
    });
    summaryRef.current?.focus();
  }

  function confirm() {
    if (toResolve > 0) showBlocked();
    else setConfirming(true);
  }

  function showToResolve() {
    const place = resolvedIn(draft, outlines);
    if (place === "summary") return showBlocked();
    setPanel(place);
    if (place === "shapes") narrow("to-resolve");
  }

  const bar = (
    <ReviewBar
      words={messages.site}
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
      backLabel={r.back}
      toResolve={toResolve}
      onToResolve={showToResolve}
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

  const insidePlots = draft.shapesInside.map(({ place, ...it }) => ({
    ...it,
    id: String(place),
    name: nameOf(String(place)),
  }));
  const inside = insidePlots.find((it) => it.id === insideId);

  const list = (
    <ShapeList
      words={messages.site}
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
      fewestPointsToJoin={draft.fewestPointsToJoin}
      filter={filter}
      onFilterChange={(next) => narrow(next)}
      insidePlot={
        insideId === undefined
          ? undefined
          : {
              name: nameOf(insideId),
              // A plot with nothing left to mark inside is no longer listed.
              count: inside ? inside.areas + inside.lines + inside.points : 0,
            }
      }
      filterAction={
        filter === "inside-plot" ? (
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              change((version) =>
                leaveOutRest({ ...ref, version, place: Number(insideId) }),
              )
            }
          >
            {r.leaveOutRest}
          </Button>
        ) : undefined
      }
      pick={pickOnMap}
      filteredIds={filteredIds}
      readiness={draft.readiness}
      title={r.shapesTab}
      summary={
        <ImportSummary
          words={messages.site}
          ref={summaryRef}
          shapes={shapes}
          readiness={draft.readiness}
          onFilter={(kind) => narrow(kind)}
          insidePlots={insidePlots}
          onShowInside={(plotId) => narrow("inside-plot", plotId)}
          notShown={draft.notShown}
          {...(againstSite ? { onShowRemoved: showRemoved } : {})}
          compact
          blocked={blocked}
          onDiscard={() => setDiscarding(true)}
        />
      }
      className="h-full"
    />
  );

  const outlinesShown = outlines.map((it) => ({
    ...it,
    area: formatArea(it.area),
    joinedFrom: it.joinedFrom.length,
  }));
  const outlinesPanel = (
    <SuggestedOutlines
      words={messages.site}
      outlines={outlinesShown}
      chosen={chosen}
      onChosenChange={setChosen}
      onAccept={(numbers) => {
        setChosen([]);
        setShownOutline(undefined);
        // Accepting says which outlines are the land, so the plots stay in it.
        const land = outlines
          .filter((it) => it.accepted)
          .map((it) => it.number);
        change((version) =>
          acceptOutlines({ ...ref, version, numbers: [...land, ...numbers] }),
        );
      }}
      onShow={(number) => {
        const it = outlines.find((other) => other.number === number);
        setShownOutline(number);
        if (it) mapRef.current?.zoomToGeometry(it.geometry);
      }}
      pending={pending}
      className="h-full"
    />
  );
  // Drawn while the outlines are looked at: the chosen ones and the one shown.
  const onMap = useMemo(
    () =>
      panel === "outlines"
        ? outlines
            .filter(
              (it) => chosen.includes(it.number) || it.number === shownOutline,
            )
            .map((it) => ({
              geometry: it.geometry,
              label: outlineName(messages.site, it),
            }))
        : undefined,
    [panel, outlines, chosen, shownOutline],
  );

  const one = selected.length === 1 ? selected[0] : undefined;
  const shapeFacts = one ? facts[one.id] : undefined;
  const shapeParts = (one && parts[one.id]) ?? [];
  const problems = choosing ? (
    <ChoosingMatch
      words={messages.site}
      // A candidate carries an overlap or a distance, as the API compares.
      by={
        choosing.choices.candidates.some((it) => it.distance !== undefined)
          ? "distance"
          : "overlap"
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

  const shapesPanel = {
    id: "shapes",
    label: r.shapesTab,
    count: shapes.length,
    content: list,
  };

  return (
    <>
      <ReviewLayout
        words={messages.site}
        className="h-full"
        aria-busy={pending}
        bar={bar}
        map={
          <SiteMap
            words={messages.site}
            className="h-full"
            mapRef={mapRef}
            shapes={mapShapes}
            selectedIds={selectedIds}
            onSelectedIdsChange={select}
            {...(againstSite ? { view, onViewChange: setView } : {})}
            onSweep={sweep}
            outlines={onMap}
            onMark={(use) => mark(selectedIds, use)}
            imagery={siteImagery}
            preview={preview}
            pick={pickOnMap}
            toasts={<ToastViewport within="map" />}
          />
        }
        panels={
          outlines.length > 0
            ? [
                {
                  id: "outlines",
                  label: messages.site.outlines.tab,
                  count: outlines.length,
                  content: outlinesPanel,
                },
                shapesPanel,
              ]
            : [shapesPanel]
        }
        panel={panel}
        onPanelChange={setPanel}
        details={
          <ShapeDetails
            words={messages.site}
            shapes={selected}
            onChange={describe}
            onShow={() => mapRef.current?.zoomTo(selectedIds)}
            problems={problems}
            // Leave out is always offered, so only Plot and Obstacle can
            // be turned off.
            marks={shapeFacts?.marks.filter((it) => it !== "left-out")}
            markOff={shapeFacts && markOffOf(shapeFacts.marksOff)}
          />
        }
        detailsOpen={selected.length > 0}
        onDetailsClose={() => setSelectedIds([])}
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

      <Toast
        tone="warning"
        open={passedOver !== undefined}
        onOpenChange={(open) => {
          if (!open) setPassedOver(undefined);
        }}
        description={passedOver
          ?.map((it) => plural(it.count, r.passedOver.cause[it.cause]))
          .join(" ")}
        dismissLabel={messages.states.close}
      >
        {plural(
          (passedOver ?? []).reduce((sum, it) => sum + it.count, 0),
          r.passedOver.title,
        )}
      </Toast>

      {draft.nextRevision === undefined ? null : (
        <ConfirmImportDialog
          words={messages.site}
          open={confirming}
          onOpenChange={setConfirming}
          revision={draft.nextRevision}
          file={file}
          readiness={draft.readiness}
          onConfirm={() =>
            startTransition(async () => {
              const result = await confirmImport(ref);
              // A confirmed draft opens the site; only a refusal comes back.
              if (result.ok) return;
              if ("blockers" in result) setBlocked(true);
              else setFailure(result.message);
              router.refresh();
            })
          }
        />
      )}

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
function tagWords(
  tag: PickTag,
  name: string,
  kind: ShapeKind,
  currentLand: CurrentLand,
  land: Record<string, CurrentLand>,
): string {
  const current = currentLand.name;
  switch (tag.cause) {
    case "overlap":
    case "distance": {
      const figure =
        tag.cause === "overlap"
          ? percent.format(tag.overlap)
          : formatLength({ value: tag.distance, unit: "m" });
      // Choosing it moves its match: say from which plot or obstacle.
      const other = tag.movesFrom && land[tag.movesFrom]?.name;
      return other
        ? fill(fixWords.candidateMatched, { name, figure, other })
        : fill(fixWords.candidate, { name, figure });
    }
    case "kind":
      return fill(fixWords.otherKind, {
        name,
        kind: fixWords.kinds[kind],
        current,
        wanted: fixWords.kinds[currentLand.kind],
      });
    case "point-not-plot":
      return fill(fixWords.pointNotPlot, { name });
    case "joined-not-obstacle":
      return fill(fixWords.joinedNotObstacle, { name });
    case "no-overlap":
      return fill(fixWords.noOverlap, { name, current });
    case "only-left-out":
      return fill(fixWords.onlyLeftOut, { name });
    case "too-far":
      // The API sends the limit with too-far (Q39).
      return tag.limit
        ? fill(fixWords.tooFar, {
            name,
            current,
            limit: formatLength(tag.limit),
          })
        : name;
  }
}
