import { useMemo, useRef, useState } from "react";
import {
  BoundaryStep,
  ChoiceStep,
  JoinPointsStep,
  outlineName,
  StepPanel,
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
import { defectQuestion, revisionLabel } from "./questions";
import { nameOf, sizeOf, type Stage, useChoice, type Wizard } from "./stage";

const words = messages.site;
const { boundary, choose, question } = words.wizard;

const NOTHING_TO_FIX = { areasToFix: [], plotsToFix: [] };

/** Step 1: which land is the site. */
export function useBoundary(w: Wizard): Stage {
  const { draft, shapes, facts } = w;
  const outlines = useMemo(
    () => w.outlines.filter((it) => w.suggestion.outlines.includes(it.number)),
    [w.outlines, w.suggestion],
  );
  const all = useMemo(() => Object.values(facts), [facts]);
  const view = useMemo(
    () => boundaryView(all, outlines, draft.progress ?? NOTHING_TO_FIX),
    [all, outlines, draft.progress],
  );
  const [manually, setManually] = useState<boolean>();
  const plots = useMemo(
    () => shapes.filter((it) => it.use === "plot").map((it) => it.id),
    [shapes],
  );
  const [selected, setSelected] = useChoice<readonly string[]>(
    draft.version,
    plots,
  );
  const [joining, setJoining] = useChoice(draft.version, false);
  // Until the land is accepted, every outline that nobody has cleared is chosen.
  const asked = draft.progress?.plotsSuggested === true;
  const cleared = (it: SuggestedOutline) =>
    placesOf(it).every((place) => facts[String(place)]?.mark !== undefined);
  const atFirst = outlines
    .filter((it) => it.accepted || (asked && !cleared(it)))
    .map((it) => it.number);
  const [chosen, setChosen] = useChoice<readonly number[]>(
    draft.version,
    atFirst,
  );
  const sweep = useSweep(w, selected, setSelected);
  const [look, setLook] = useChoice<string | undefined>(
    view.kind === "fix" ? view.place : "none",
    undefined,
  );

  const land = outlines.flatMap(placesOf).map(String);

  if (view.kind === "fix") {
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

  const byHand = manually ?? (view.kind === "choose" || joining);
  const back =
    outlines.length > 0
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
            label: boundary.manually,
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
    const mine = outlines.filter((it) => chosen.includes(it.number));
    const accepted =
      mine.length === plots.length && mine.every((it) => it.accepted);
    const toggle = (numbers: readonly number[]) => {
      const gone = mine.find((it) => !numbers.includes(it.number));
      setChosen(numbers);
      if (gone)
        w.say(fill(boundary.cleared, { name: outlineName(words, gone) }), () =>
          setChosen(chosen),
        );
    };
    return {
      screen: "suggestions",
      focus: land,
      panel: (
        <BoundaryStep
          words={words}
          outlines={outlines.map((it) => ({
            number: it.number,
            name: it.name,
            area: formatArea(it.area),
            joinedFrom: it.joinedFrom.length,
            match: it.match,
          }))}
          chosen={chosen}
          onChosenChange={toggle}
          // Suggested outlines never share land, so their areas add up (Q28).
          total={formatArea({
            value: mine.reduce((sum, it) => sum + it.area.value, 0),
            unit: "m2",
          })}
          revision={
            w.from && {
              number: w.from.number,
              note: fill(boundary.revisionArea, {
                revision: w.from.number,
                area: formatArea(w.from.area),
              }),
            }
          }
          accepted={accepted}
          rechecks={draft.progress?.obstaclesChecked ?? false}
          onManually={() => setManually(true)}
          onNext={() => {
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
          }}
          pending={w.pending}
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
    // What to choose from, or the land as it is now.
    focus: plots.length > 0 ? plots : shapes.map((it) => it.id),
    panel: (
      <ChooseLand
        shapes={shapes}
        selected={selected}
        onSelected={setSelected}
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
      onSelectedIdsChange: (ids) =>
        setSelected(ids.filter((id) => facts[id]?.origin !== "by-hand")),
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
  ...panel
}: {
  shapes: readonly SiteShape[];
  selected: readonly string[];
  onSelected: (ids: readonly string[]) => void;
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
          choosing={LAND}
          summary={heading}
        />
      )}
    />
  );
}

const LAND = { noteOf: sizeOf };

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
  const over = outlines.flatMap((it): SiteMapOutline[] => {
    const mine: SiteMapOutline[] = chosen.includes(it.number)
      ? []
      : [
          {
            geometry: it.geometry,
            label: outlineName(words, it),
            look: "cleared",
          },
        ];
    const land = it.match?.shapeChanged ? w.land[it.match.id] : undefined;
    return land
      ? [
          ...mine,
          {
            geometry: land.geometry,
            label: revisionLabel(w),
            look: "current",
          },
        ]
      : mine;
  });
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
