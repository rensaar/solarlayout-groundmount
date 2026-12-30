import { type ReactNode, useCallback, useMemo, useState } from "react";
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
import type { SiteMapOutline, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import {
  lastTickWins,
  outlineId,
  tickedPlots,
} from "@/application/site/land-ticks";
import { formatArea } from "@/application/site/view";
import { boundaryView } from "@/application/site/wizard";
import {
  acceptOutlines,
  joinPoints,
  markShapes,
} from "@/components/site/actions";
import type { SuggestedOutline } from "@/domain/site";
import { messages } from "@/lib/messages";
import { defectQuestion } from "./questions";
import { nameOf, sizeOf, type Stage, useChoice, type Wizard } from "./stage";
import { useOverlapQuestion } from "../use-overlap-question";
import { useLandCheck } from "./use-land-check";
import { useMapChoosing } from "./use-map-choosing";
import { useTicks } from "./use-ticks";

const words = messages.site;
const { card } = words;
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
  // The suggestions and the file's shapes have the same ticks. What is a plot has one, and what is suggested.
  const start = useMemo(
    () => [
      ...new Set([
        ...plots,
        ...(w.corrected
          ? []
          : outlines
              .filter((it) => w.suggestion.chosen.includes(it.number))
              .map(outlineId)),
      ]),
    ],
    [plots, outlines, w.corrected, w.suggestion],
  );
  const ticking = useTicks<string>(start, { key: draft.version });
  const { ids: ticked } = ticking;
  const [joining, setJoining] = useChoice(draft.version, false);
  const choosing = useMapChoosing(w);
  const [look, setLook] = useChoice<string | undefined>(
    view.kind === "fix" ? view.place : "none",
    undefined,
  );

  const byHand =
    w.corrected || (manually ?? (view.kind === "choose" || joining));
  const suggested = useMemo(
    () => suggestedOn(w.onMap, outlines, ticked),
    [w.onMap, outlines, ticked],
  );
  const suggesting = w.look.on("suggestions");
  // What the person looks at has its own edge, which a cleared outline would cover.
  const cleared = useMemo(
    () =>
      outlines
        .filter((it) => {
          const id = outlineId(it);
          return id !== suggesting.id && !ticked.includes(id);
        })
        .map((it): SiteMapOutline => ({
          geometry: it.geometry,
          label: outlineName(words, it),
          look: "cleared",
        })),
    [outlines, ticked, suggesting.id],
  );
  /** Outlines joined from several shapes. The file has no shape for them. */
  const joinedOutlines = useMemo(
    () => (w.corrected ? [] : outlines.filter((it) => it.place === undefined)),
    [w.corrected, outlines],
  );
  const joined = useMemo(() => joinedOutlines.map(asShape), [joinedOutlines]);
  const joinedRows = useMemo(
    () =>
      joinedOutlines.map((it) => ({
        ...asShape(it),
        name: joinedName(it, w.byId),
      })),
    [joinedOutlines, w.byId],
  );
  const chosen = useMemo(
    () => chosenOn(w.onMap, joined, ticked),
    [w.onMap, joined, ticked],
  );
  const find = useCallback(
    (id: string) => joined.find((it) => it.id === id) ?? w.byId.get(id),
    [joined, w.byId],
  );
  const calledAs = (id: string) => {
    const outline = outlines.find((it) => outlineId(it) === id);
    return outline ? outlineName(words, outline) : nameOf(find(id), id);
  };
  const landIds = outlines.flatMap(placesOf).map(String);
  const placesInOutlines = new Set(landIds);
  const isPoint = (id: string) => facts[id]?.joinable === true;
  const land = ticked.filter((id) => !isPoint(id));
  const ticksSent = tickedPlots(land, outlines);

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
    !isShown || isFixing ? undefined : ticksSent,
  );

  if (view.kind === "fix" && !w.corrected) {
    const id = String(view.place);
    const defect = defectQuestion(w, id);
    if (defect) {
      const answer =
        defect.answers.find((it) => it.id === look) ?? defect.answers[0];
      return {
        screen: `fix-${id}`,
        focus: [...landIds, id],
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
          shapes: suggested.shapes,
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
            ticking.choose(points);
            setManually(true);
          }}
          pending={w.pending}
        />
      ),
      map: { outlines: joinedThrough(w, points) },
    };
  }

  /** Ticks these. The last tick wins over one that it cannot go with, and the page says so. */
  const tick = (ids: readonly string[], isSaid: boolean) => {
    const settled = lastTickWins(ids, ticked, outlines);
    const step = ticking.choose(settled.ids);
    if (!step) return undefined;
    const text = clearedText(settled, calledAs);
    const [changed] = [...step.took, ...step.put];
    if (text) w.say(text, step);
    else if (isSaid && changed)
      w.say(
        fill(step.took.length > 0 ? boundary.cleared : boundary.ticked, {
          name: calledAs(changed),
        }),
        step,
      );
    return step;
  };
  const toggle = (id: string, isTicked: boolean, isSaid: boolean) =>
    tick(isTicked ? [...ticked, id] : ticked.filter((it) => it !== id), isSaid);
  const was = new Set(start);
  /** What the card says of a shape that is ticked or can be, with the button for its tick. */
  const asLand = (id: string) =>
    ticked.includes(id)
      ? {
          state: card.land.chosen,
          action: {
            label: card.takeOut,
            onClick: () => void toggle(id, false, false),
          },
        }
      : {
          state: was.has(id) ? card.land.gone : card.land.not,
          action: {
            label: card.land.take,
            onClick: () => void toggle(id, true, false),
          },
        };
  const isSame =
    land.length === plots.length && land.every((id) => plots.includes(id));
  /** Makes what is ticked the land. */
  const accept = (done: () => void) => {
    // The API takes a request without places for one from the suggestions alone, which leaves other plots.
    const stays = ticksSent.places
      ? []
      : plots.filter((id) => !placesInOutlines.has(id));
    if (stays.length > 0)
      void w.change((version) =>
        markShapes({
          ...w.ref,
          version,
          selection: { places: stays.map(Number) },
          mark: "left-out",
        }),
      );
    void w.change(
      async (version, _, missed) =>
        // Half of what the person ticked is not their land.
        missed
          ? undefined
          : acceptOutlines({ ...w.ref, version, ticked: ticksSent }),
      done,
    );
  };

  if (!byHand) {
    const looking = suggesting;
    // A plot that was chosen by hand is land too, so it has its tick here.
    const others = [...new Set([...start, ...land])].filter(
      (id) => !outlines.some((it) => outlineId(it) === id) && !isPoint(id),
    );
    return {
      screen: "suggestions",
      ticks: ticking.steps,
      onEscape: looking.id === undefined ? undefined : looking.close,
      focus: landIds,
      primary: {
        label: boundary.next,
        disabled: land.length === 0,
        onClick: () => (isSame ? w.go() : accept(() => w.go())),
      },
      panel: (
        <BoundaryStep
          words={words}
          outlines={[
            ...outlines.map((it) => ({
              id: outlineId(it),
              name: outlineName(words, it),
              area: formatArea(it.area),
            })),
            ...others.map((id) => {
              const shape = find(id);
              return { id, name: calledAs(id), area: shape && sizeOf(shape) };
            }),
          ]}
          chosen={ticked}
          onTick={(id, isTicked) => void toggle(id, isTicked, true)}
          lookedAtId={looking.id}
          onLook={looking.show}
          card={looking.card({
            find: (id) => suggested.byId.get(id) ?? find(id),
            facts,
            is: ({ id }) =>
              others.includes(id) || outlines.some((it) => outlineId(it) === id)
                ? asLand(id)
                : {
                    state: facts[id]?.namedType
                      ? card.land.obstacle
                      : card.land.other,
                  },
          })}
          revision={w.from?.number}
          warning={warning}
          rechecks={!isSame && draft.progress?.obstaclesChecked === true}
          onManually={() => setManually(true)}
        />
      ),
      map: {
        shapes: suggested.shapes,
        outlines: cleared,
        ...looking.map,
      },
    };
  }

  const looking = w.look.on("choose-land");
  const points = ticked.filter(isPoint);
  const canTick = (id: string) =>
    isPoint(id) ||
    joined.some((it) => it.id === id) ||
    (facts[id]?.origin !== "by-hand" &&
      facts[id]?.marks.includes("plot") === true);

  if (joining && points.length > 0) {
    const inFile = [...points].sort((a, b) => Number(a) - Number(b));
    return {
      screen: "join",
      focus: inFile,
      panel: (
        <JoinPointsStep
          words={words}
          points={inFile.map((id) => nameOf(w.byId.get(id), id))}
          onJoin={() => {
            const join = () =>
              void w.change(
                async (version, _, missed) =>
                  missed
                    ? undefined
                    : joinPoints({
                        ...w.ref,
                        version,
                        places: inFile.map(Number),
                      }),
                () => w.go(),
              );
            // The other ticks are land too, and would be gone with the next version.
            if (land.length > 0 && !isSame) accept(() => undefined);
            join();
          }}
          onOther={() => setJoining(false)}
          pending={w.pending}
        />
      ),
      map: {
        shapes: chosen,
        pointIds: inFile,
        outlines: joinedThrough(w, inFile),
      },
    };
  }

  const enough = points.length >= draft.fewestPointsToJoin;
  const go = () => {
    setManually(undefined);
    w.go();
  };
  return {
    screen: "choose-land",
    ticks: ticking.steps,
    onEscape: looking.id === undefined ? undefined : looking.close,
    closeUp: looking.isChoosing,
    // What to choose from, or the land as it is now.
    focus: plots.length > 0 ? plots : shapes.map((it) => it.id),
    panel: (
      <ChooseLand
        shapes={shapes}
        made={joinedRows}
        ticked={ticked}
        onTicked={(ids) => void tick(ids, false)}
        canTick={(it) => canTick(it.id)}
        lookedAtId={looking.id}
        onLook={looking.show}
        card={looking.card({
          find,
          facts,
          is: ({ id }) =>
            canTick(id) ? asLand(id) : { state: card.land.cannot },
        })}
        warning={warning}
        link={back}
        primary={
          points.length > 0
            ? {
                label: enough
                  ? plural(points.length, choose.land.points)
                  : fill(choose.land.fewest, {
                      count: draft.fewestPointsToJoin,
                    }),
                disabled: !enough,
                onClick: () => setJoining(true),
              }
            : {
                label:
                  land.length === 0
                    ? choose.land.none
                    : plural(
                        land.length,
                        isSame ? boundary.keep : boundary.accept,
                      ),
                disabled: land.length === 0,
                onClick: () => (isSame ? w.go() : accept(go)),
              }
        }
        pending={w.pending}
      />
    ),
    map: {
      shapes: chosen,
      pointIds: points,
      ...looking.map,
      ...choosing.onMap({
        look: looking,
        find,
        ticked,
        ticks: ticking.steps,
        canTick,
        // Land that is a plot already does not go without a word.
        onTicked: (ids) =>
          tick(
            ids,
            ids.length === ticked.length - 1 &&
              plots.some((id) => ticked.includes(id) && !ids.includes(id)),
          ),
      }),
    },
  };
}

/** What the page says of the ticks that another tick cleared. Undefined when it cleared none. */
function clearedText(
  { outer, inner }: Pick<ReturnType<typeof lastTickWins>, "outer" | "inner">,
  calledAs: (id: string) => string,
) {
  const said = boundary.inside;
  const [lost] = outer;
  if (lost !== undefined)
    return fill(plural(outer.length, said.outer), { name: calledAs(lost) });
  const [first] = inner;
  return (
    first &&
    fill(plural(inner.length, said.inner), {
      name: calledAs(first.id),
      outline: calledAs(first.outline),
    })
  );
}

function ChooseLand({
  shapes,
  made,
  ticked,
  onTicked,
  canTick,
  lookedAtId,
  onLook,
  warning,
  ...panel
}: {
  shapes: readonly SiteShape[];
  made: readonly SiteShape[];
  ticked: readonly string[];
  onTicked: (ids: readonly string[]) => void;
  canTick: (shape: SiteShape) => boolean;
  lookedAtId: string | undefined;
  onLook: (id: string) => void;
  warning: AlertWords | undefined;
  card: ReactNode;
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
          made={made}
          selectedIds={ticked}
          onSelectedIdsChange={onTicked}
          canTick={canTick}
          lookedAtId={lookedAtId}
          onLook={onLook}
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

/** An outline that is joined from several shapes, for the map. */
const asShape = (outline: SuggestedOutline): SiteShape => ({
  id: outlineId(outline),
  name: outlineName(words, outline),
  use: "unmarked",
  geometry: outline.geometry,
  area: outline.area.value,
});

/** "Outline 3, joined from 4 lines". */
function joinedName(outline: SuggestedOutline, byId: Wizard["byId"]) {
  const { joinedFrom } = outline;
  const areLines = joinedFrom.every(
    (place) => byId.get(String(place))?.geometry.type !== "Polygon",
  );
  return fill(
    plural(
      joinedFrom.length,
      areLines ? words.outlines.joinedLines : words.outlines.joined,
    ),
    { name: outlineName(words, outline) },
  );
}

/** The suggestions on the map: the ticked ones as plots, the others as cleared. */
function suggestedOn(
  onMap: readonly SiteShape[],
  outlines: readonly SuggestedOutline[],
  ticked: readonly string[],
) {
  const land = new Set(ticked);
  const byOutline = new Map(outlines.map((it) => [outlineId(it), it]));
  const joined = outlines.filter((it) => it.place === undefined).map(asShape);
  const shapes = [...onMap, ...joined].map((shape): SiteShape => {
    const outline = byOutline.get(shape.id);
    const name = outline ? outlineName(words, outline) : shape.name;
    if (land.has(shape.id) && shape.geometry.type !== "Point")
      return { ...shape, name, use: "plot" };
    if (outline)
      // Its name is on the cleared outline.
      return { ...shape, name, label: "", use: "unmarked" };
    return shape.use === "plot" ? { ...shape, use: "unmarked" } : shape;
  });
  return {
    shapes,
    byId: new Map(shapes.map((it) => [it.id, it])),
  };
}

/** The file's shapes on the map while the user ticks their land: what is ticked is drawn as a plot. */
function chosenOn(
  onMap: readonly SiteShape[],
  joined: readonly SiteShape[],
  ticked: readonly string[],
) {
  const land = new Set(ticked);
  return [...onMap, ...joined].map((shape): SiteShape =>
    // A point that is ticked has its number.
    land.has(shape.id) && shape.geometry.type !== "Point"
      ? { ...shape, use: "plot" }
      : shape.use === "plot"
        ? { ...shape, use: "unmarked" }
        : shape,
  );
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
