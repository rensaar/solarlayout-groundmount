import { useMemo, useRef, useState } from "react";
import {
  type AlertWords,
  BoundaryStep,
  ChoiceStep,
  JoinPointsStep,
  outlineName,
  StepPanel,
  StepWarning,
  type StepPanelProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import { ShapeList } from "@solarlayout/ui/site/shape-list";
import type {
  SiteMapOutline,
  SiteShape,
  SweptArea,
} from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { selectionOf, type Swept } from "@/application/site/selection";
import { formatArea } from "@/application/site/view";
import { boundaryView } from "@/application/site/wizard";
import {
  acceptOutlines,
  joinPoints,
  markShapes,
  shapesInMapArea,
} from "@/components/site/actions";
import type { SuggestedOutline } from "@/domain/site";
import { messages } from "@/lib/messages";
import { defectQuestion } from "./questions";
import { nameOf, sizeOf, type Stage, useChoice, type Wizard } from "./stage";
import { useOverlapQuestion } from "../use-overlap-question";
import { useLandCheck } from "./use-land-check";
import { useTicks } from "./use-ticks";

const words = messages.site;
const { boundary, changes, choose, question } = words.wizard;

const NOTHING_TO_FIX = { areasToFix: [], plotsToFix: [] };

/** Step 1: which land is the site. */
export function useBoundary(w: Wizard, isShown: boolean): Stage {
  const { draft, shapes, facts } = w;
  const outlines = useMemo(
    () => w.outlines.filter((it) => w.suggestion.outlines.includes(it.number)),
    [w.outlines, w.suggestion],
  );
  const all = useMemo(() => Object.values(facts), [facts]);
  const view = useMemo(
    () =>
      boundaryView(
        all,
        outlines,
        draft.progress ?? NOTHING_TO_FIX,
        draft.overlaps,
      ),
    [all, outlines, draft.progress, draft.overlaps],
  );
  const [manually, setManually] = useState<boolean>();
  const plots = useMemo(
    () => shapes.filter((it) => it.use === "plot").map((it) => it.id),
    [shapes],
  );
  const choosing = useTicks<string>(plots, { key: draft.version });
  const { ids: selected, choose: setSelected } = choosing;
  const [joining, setJoining] = useChoice(draft.version, false);
  const outlining = useTicks<number>(w.suggestion.chosen, {
    key: draft.version,
  });
  const chosen = outlining.ids;
  const sweep = useSweep(w, selected, setSelected);
  const [look, setLook] = useChoice<string | undefined>(
    view.kind === "fix" ? view.place : "none",
    undefined,
  );

  const land = outlines.flatMap(placesOf).map(String);

  const byHand =
    w.corrected || (manually ?? (view.kind === "choose" || joining));
  const mine = outlines.filter((it) => chosen.includes(it.number));
  const isFixing =
    (view.kind === "fix" || view.kind === "overlap") && !w.corrected;
  const overlapping = useOverlapQuestion({
    target: w.ref,
    draft,
    overlap:
      isShown && isFixing && view.kind === "overlap" ? view.overlap : undefined,
    shapes: w.onMap,
    nameOf: (place) => nameOf(w.byId.get(String(place)), String(place)),
    change: w.change,
    pending: w.pending,
    onSolved: (said) => {
      w.go();
      w.say(said, "last");
    },
  });
  const warning = useLandCheck(
    draft,
    !isShown || isFixing
      ? undefined
      : byHand
        ? { places: selected.map(Number) }
        : { numbers: mine.map((it) => it.number) },
  );

  if (view.kind === "fix" && !w.corrected) {
    const id = String(view.place);
    const defect = defectQuestion(w, id);
    if (defect) {
      const answer =
        defect.answers.find((it) => it.id === look) ?? defect.answers[0];
      return {
        screen: `fix-${id}`,
        focus: [...land, id],
        closeUp: true,
        panel: (
          <ChoiceStep
            key={id}
            title={question.first}
            body={defect.first ?? defect.body}
            label={question.options}
            choices={defect.answers}
            onLook={setLook}
            onAnswer={(chosenId) => {
              const it = defect.answers.find((one) => one.id === chosenId);
              if (it) w.change(it.change);
            }}
            pending={w.pending}
          />
        ),
        map: {
          ...drawn(
            w,
            outlines.filter((it) => chosen.includes(it.number)),
            chosen,
          ),
          selectedIds: [id],
          preview: answer.preview,
        },
      };
    }
  }

  if (overlapping) return { ...overlapping, closeUp: true };

  const back = w.corrected
    ? { label: changes.back, onClick: () => w.go() }
    : outlines.length > 0
      ? {
          label: choose.land.suggestions,
          onClick: () => {
            setJoining(false);
            setManually(false);
          },
        }
      : undefined;

  if (view.kind === "none" && !byHand)
    return {
      screen: "no-boundary",
      panel: (
        <StepPanel
          title={boundary.none.title}
          body={boundary.none.body}
          primary={{
            label: changes.more.land,
            onClick: () => setManually(true),
          }}
        />
      ),
    };

  if (view.kind === "join" && !byHand) {
    const points = (facts[String(view.place)]?.joinedFrom ?? []).map(String);
    return {
      screen: "join",
      focus: [String(view.place)],
      panel: (
        <JoinPointsStep
          words={words}
          points={points.map((id) => nameOf(w.byId.get(id), id))}
          onJoin={() =>
            w.change(
              (version) =>
                markShapes({
                  ...w.ref,
                  version,
                  selection: { places: [view.place] },
                  mark: "plot",
                }),
              () => w.go(),
            )
          }
          onOther={() => {
            setSelected(points);
            setManually(true);
          }}
          pending={w.pending}
        />
      ),
      map: { outlines: joinedThrough(w, points) },
    };
  }

  if (!byHand) {
    const accepted =
      mine.length === plots.length && mine.every((it) => it.accepted);
    const toggle = (numbers: readonly number[]) => {
      const step = outlining.choose(numbers);
      const [changed] = step ? [...step.put, ...step.took] : [];
      const outline = outlines.find((it) => it.number === changed);
      if (step && outline)
        w.say(
          fill(step.put.length > 0 ? boundary.ticked : boundary.cleared, {
            name: outlineName(words, outline),
          }),
          step,
        );
    };
    const next = () => {
      if (accepted) return w.go();
      w.change(
        (version) =>
          acceptOutlines({
            ...w.ref,
            version,
            numbers: mine.map((it) => it.number),
          }),
        () => w.go(),
      );
    };
    return {
      screen: "suggestions",
      ticks: outlining.steps,
      focus: land,
      primary: {
        label: boundary.next,
        disabled: mine.length === 0,
        onClick: next,
      },
      panel: (
        <BoundaryStep
          words={words}
          outlines={outlines.map((it) => ({
            number: it.number,
            name: it.name,
            area: formatArea(it.area),
          }))}
          chosen={chosen}
          onChosenChange={toggle}
          revision={w.from?.number}
          warning={warning}
          rechecks={!accepted && draft.progress?.obstaclesChecked === true}
          onManually={() => setManually(true)}
        />
      ),
      map: {
        ...drawn(w, outlines, chosen),
        toggles: true,
        onSelectedIdsChange: ([id]) => {
          const hit = outlines.find((it) => idOf(it) === id);
          if (!hit) return;
          toggle(
            chosen.includes(hit.number)
              ? chosen.filter((it) => it !== hit.number)
              : [...chosen, hit.number],
          );
        },
      },
    };
  }

  const inFile = [...selected].sort((a, b) => Number(a) - Number(b));
  const added = inFile.filter((id) => w.byId.get(id)?.use !== "plot");
  const removed = plots.filter((id) => !selected.includes(id));
  const points =
    added.length > 0 && added.every((id) => w.byId.get(id)?.joinable === true);

  if (joining && points)
    return {
      screen: "join",
      focus: added,
      panel: (
        <JoinPointsStep
          words={words}
          points={added.map((id) => nameOf(w.byId.get(id), id))}
          onJoin={() =>
            w.change(
              (version) =>
                joinPoints({ ...w.ref, version, places: added.map(Number) }),
              () => w.go(),
            )
          }
          onOther={() => setJoining(false)}
          pending={w.pending}
        />
      ),
      map: { selectedIds: added, outlines: joinedThrough(w, added) },
    };

  const enough = added.length >= draft.fewestPointsToJoin;
  const same = added.length === 0 && removed.length === 0;
  const accept = () => {
    const go = () => {
      setManually(undefined);
      w.go();
    };
    const mark =
      (ids: readonly string[], as: "plot" | "left-out") => (version: number) =>
        markShapes({
          ...w.ref,
          version,
          selection: selectionOf(ids, shapes, draft.version, sweep.swept()),
          mark: as,
        });
    if (removed.length > 0)
      w.change(mark(removed, "left-out"), added.length > 0 ? undefined : go);
    if (added.length > 0) w.change(mark(added, "plot"), go);
  };
  return {
    screen: "choose-land",
    ticks: choosing.steps,
    // What to choose from, or the land as it is now.
    focus: plots.length > 0 ? plots : shapes.map((it) => it.id),
    panel: (
      <ChooseLand
        shapes={shapes}
        selected={selected}
        onSelected={setSelected}
        warning={warning}
        link={back}
        primary={
          points
            ? {
                label: enough
                  ? plural(added.length, choose.land.points)
                  : fill(choose.land.fewest, {
                      count: draft.fewestPointsToJoin,
                    }),
                disabled: !enough,
                onClick: () => setJoining(true),
              }
            : {
                label:
                  selected.length === 0
                    ? choose.land.none
                    : plural(
                        selected.length,
                        same ? boundary.keep : boundary.accept,
                      ),
                disabled: selected.length === 0,
                onClick: same ? () => w.go() : accept,
              }
        }
        pending={w.pending}
      />
    ),
    map: {
      selectedIds: selected,
      onSelectedIdsChange: (ids) => {
        const step = setSelected(
          ids.filter((id) => facts[id]?.origin !== "by-hand"),
        );
        const [gone] = step?.took ?? [];
        // Land that is a plot already does not go without a word.
        if (step?.took.length === 1 && gone && plots.includes(gone))
          w.say(
            fill(boundary.cleared, { name: nameOf(w.byId.get(gone), gone) }),
            step,
          );
      },
      onSweep: sweep.sweep,
      tools: true,
      toggles: true,
    },
  };
}

/** Selects what the backend finds in an area drawn on the map. */
export function useSweep(
  w: Pick<Wizard, "draft">,
  selected: readonly string[],
  onSelected: (ids: readonly string[]) => void,
) {
  const last = useRef<Swept>(undefined);
  const turns = useRef(0);
  const { id, version } = w.draft;
  return {
    /** The last area drawn, which names thousands of shapes without a list. */
    swept: () => last.current,
    sweep(area: SweptArea, how: "only" | "add" | "remove") {
      turns.current += 1;
      const turn = turns.current;
      void shapesInMapArea({ importId: id, area }).then((ids) => {
        // A later area was drawn while this one was on its way.
        if (!ids || turn !== turns.current) return;
        last.current = { area, ids, version };
        const found = new Set(ids);
        const others = selected.filter((it) => !found.has(it));
        onSelected(how === "remove" ? others : [...others, ...ids]);
      });
    },
  };
}

function ChooseLand({
  shapes,
  selected,
  onSelected,
  warning,
  ...panel
}: {
  shapes: readonly SiteShape[];
  selected: readonly string[];
  onSelected: (ids: readonly string[]) => void;
  warning: AlertWords | undefined;
} & Pick<StepPanelProps, "link" | "primary" | "pending">) {
  const phone = useWizardSize() === "phone";
  return (
    <StepPanel
      {...panel}
      title={choose.land.title}
      body={phone ? choose.land.bodyShort : choose.land.body}
      fill={(heading) => (
        <ShapeList
          words={words}
          title={choose.shapes}
          shapes={shapes}
          selectedIds={selected}
          onSelectedIdsChange={onSelected}
          noteOf={sizeOf}
          summary={heading}
        />
      )}
    >
      <StepWarning warning={warning} />
    </StepPanel>
  );
}

/** The shapes in the file that an outline is made of. */
const placesOf = ({ place, joinedFrom }: SuggestedOutline) =>
  place === undefined ? joinedFrom : [place];

/** What the map calls an outline: its shape's id, or its own if it is joined from several. */
const idOf = ({ place, number }: SuggestedOutline) =>
  place === undefined ? `outline-${number}` : String(place);

/** The suggestions on the map: the chosen ones as plots, the others as cleared. */
function drawn(
  w: Wizard,
  outlines: readonly SuggestedOutline[],
  chosen: readonly number[],
) {
  const byId = new Map(outlines.map((it) => [idOf(it), it]));
  const joined = outlines
    .filter((it) => it.place === undefined)
    .map((it): SiteShape => ({
      id: idOf(it),
      name: outlineName(words, it),
      use: "plot",
      geometry: it.geometry,
    }));
  const shapes = [...w.onMap, ...joined].map((shape): SiteShape => {
    const outline = byId.get(shape.id);
    if (!outline) return shape;
    const name = outlineName(words, outline);
    return chosen.includes(outline.number)
      ? { ...shape, name, use: "plot" }
      : // Its name is on the cleared outline.
        { ...shape, name, label: "", use: "unmarked" };
  });
  const over = outlines
    .filter((it) => !chosen.includes(it.number))
    .map((it): SiteMapOutline => ({
      geometry: it.geometry,
      label: outlineName(words, it),
      look: "cleared",
    }));
  return { shapes, outlines: over };
}

/** The outline that joining the points in this order makes. */
function joinedThrough(
  w: Wizard,
  ids: readonly string[],
): SiteMapOutline[] | undefined {
  const corners = ids.flatMap((id) => {
    const geometry = w.byId.get(id)?.geometry;
    return geometry?.type === "Point" ? [geometry.coordinates] : [];
  });
  const [first] = corners;
  return first
    ? [
        {
          geometry: { type: "Polygon", coordinates: [[...corners, first]] },
          label: "",
        },
      ]
    : undefined;
}
