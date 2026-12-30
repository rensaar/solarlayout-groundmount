import { type RefObject, useEffect, useMemo, useState } from "react";
import {
  type AddedRow,
  type ChangeRow,
  ChangesStep,
  type ChangesStepProps,
  ChoiceStep,
  type MadeRepair,
  type MatchOptions,
} from "@solarlayout/ui/site/import-wizard";
import type {
  ObstacleType,
  SiteMapHandle,
} from "@solarlayout/ui/site/site-map";
import { formatSetback } from "@solarlayout/ui/site/size";
import { fill, plural } from "@/application/projects/view";
import { changeGroups, closestShapes } from "@/application/site/changes";
import { fixesOf } from "@/application/site/fixes";
import { overlapQuestion } from "@/application/site/overlap-question";
import {
  askedOf,
  keepersOf,
  pairOf,
  toSolveOf,
} from "@/application/site/overlaps";
import { solvedGroups } from "@/application/site/solved-overlaps";
import { removedId, withChanges } from "@/application/site/shapes";
import {
  descriptionOf,
  formatArea,
  formatLength,
  givenSetback,
  setbackShown,
  tooMuchLandWords,
} from "@/application/site/view";
import {
  confirmMatch,
  describeShape,
  givePlotSetback,
  markAsNew,
  markShapes,
  matchCandidates,
  removeObstacle,
  undoRepair,
} from "@/components/site/actions";
import type { MatchCandidate, NoticeKind, SiteChange } from "@/domain/site";
import { WithEmail } from "@/components/with-email";
import { messages } from "@/lib/messages";
import { useBuildable } from "../use-buildable";
import { useOverlapQuestion } from "../use-overlap-question";
import { defectQuestion } from "./questions";
import { nameOf, sizeOf, type Stage, type Wizard } from "./stage";
import { shapeCard } from "./use-look";
import { obstacleState } from "./obstacle-parts";
import type { Shown } from "./use-obstacles";
import { useOpenGroups } from "./use-open-groups";

const words = messages.site;
const { changes: say, check, obstacles, question } = words.wizard;

/** How many shapes a plot or obstacle is chosen from: as many as a short list holds. */
const CHOICES = 7;

/** Marks the row of an overlap among those of the shapes to fix. */
const OVERLAP = "overlap-";

/** Stands for the setback of all plots among those to check, which have a place. */
const PLOT_SETBACK = "plot-setback";

const NOTHING: { ids: readonly string[]; also: readonly string[] } = {
  ids: [],
  also: [],
};
const NOTHING_TO_FIX = { areasToFix: [], plotsToFix: [], questionsOpen: [] };

/** What the map calls the plot or obstacle that a change is about. */
const list = new Intl.ListFormat("en-IN", { type: "conjunction" });

/** The shapes with a notice of a kind. */
const placesWith = (facts: Wizard["facts"], kind: NoticeKind) =>
  Object.keys(facts).filter((id) => facts[id]?.notices.includes(kind));

const idOf = ({ place, id }: SiteChange) =>
  place === undefined ? removedId(id ?? "") : String(place);

/**
 * The last look at an import: what it changes on the site, in groups. A
 * corrected file has only this screen: what the steps ask of other land, it
 * asks here, and the screens that only the user can answer open from it.
 */
export function useCheck(
  w: Wizard,
  {
    map,
    isShown,
    onObstacles,
  }: {
    isShown: boolean;
    map: RefObject<SiteMapHandle | null>;
    onObstacles: (what: Shown) => void;
  },
): Stage & {
  /** Why it cannot be saved. Undefined once it can. */
  reason: string | undefined;
} {
  const { draft, facts, byId, corrected: hasOneScreen } = w;
  const buildable = useBuildable(w.ref.projectId, draft, isShown);
  const needsType = draft.readiness.blockers.some(
    (it) => it.kind === "no-type",
  );
  /** What the person looks at, with the other shapes under the click on the map that chose it. */
  const [{ ids: selected, also }, setLooked] = useState(NOTHING);
  const select = (
    ids: readonly string[],
    also: readonly string[] = NOTHING.also,
  ) => setLooked({ ids, also });
  const [covers, setCovers] = useState(true);
  const [fixing, setFixing] = useState<string>();
  /** The overlap that is asked: by its pair, or the first to solve. */
  const [asking, setAsking] = useState<{ pair: string } | "first">();
  const [look, setLook] = useState<string>();
  /** What was left out here, with its type: its row stays, to take it back. */
  const [cleared, setCleared] = useState<
    ReadonlyMap<string, { change: SiteChange; type?: ObstacleType }>
  >(new Map());
  const [read, setRead] = useState<{
    land: string;
    version: number;
    candidates: readonly MatchCandidate[];
  }>();

  const groups = useMemo(
    () => changeGroups(w.changes, draft.progress ?? NOTHING_TO_FIX),
    [w.changes, draft.progress],
  );
  const onMap = useMemo(
    () => (w.from ? withChanges(w.onMap, w.changes, w.land) : w.onMap),
    [w.from, w.onMap, w.changes, w.land],
  );
  const repairs = useMemo(
    () => repairsOf({ shapes: w.shapes, facts }),
    [w.shapes, facts],
  );

  const nameAt = (place: number) =>
    nameOf(byId.get(String(place)), String(place));
  const solved = solvedGroups({
    draft,
    revision: w.from?.number,
    nameOf: nameAt,
  });
  const [open, setOpen] = useOpenGroups(
    [
      "fix",
      ...(needsType ? (["added"] as const) : []),
      // What was done for the user is there to read before Save.
      ...(solved.length + repairs.length > 0 ? (["information"] as const) : []),
    ],
    [
      ...(draft.plotSetbackToCheck ? [PLOT_SETBACK] : []),
      ...placesWith(facts, "setback-to-check"),
    ],
  );
  const toSolve = toSolveOf(draft.overlaps);
  const asked = isShown ? askedOf(draft.overlaps, asking) : undefined;
  const overlapping = useOverlapQuestion({
    target: w.ref,
    draft,
    overlap: asked,
    shapes: w.onMap,
    nameOf: nameAt,
    change: w.change,
    pending: w.pending,
    onBack: () => setAsking(undefined),
    onSolved: (said) => {
      setAsking(asked?.state === "to-solve" ? "first" : undefined);
      w.say(said, "last");
    },
  });

  // The row that is open says which shapes could be it.
  const [only] = selected;
  const matching = hasOneScreen
    ? [...groups.corrected, ...groups.removed, ...groups.dropped].find(
        (it) => idOf(it) === only,
      )
    : undefined;
  const land = matching?.id;
  const { id: importId, version } = draft;
  useEffect(() => {
    if (land === undefined) return;
    let isLate = false;
    void matchCandidates({ importId, landId: land }).then((found) => {
      if (found && !isLate) setRead({ land, version, candidates: found });
    });
    return () => {
      isLate = true;
    };
  }, [importId, land, version]);

  const typeOf = (id: string) => byId.get(id)?.obstacleType;
  const kindOf = (change: SiteChange, type = typeOf(idOf(change))) =>
    change.mark === "plot"
      ? words.shape.use.plot
      : type && words.shape.type[type];
  const row = (change: SiteChange, note?: string): ChangeRow => ({
    id: idOf(change),
    name: change.name || nameOf(byId.get(idOf(change)), idOf(change)),
    note,
  });
  const corrected = groups.corrected.map((it) => {
    const keepers =
      it.place === undefined ? [] : keepersOf(draft.overlaps, it.place);
    const note =
      it.areaBefore && it.areaAfter
        ? fill(say.areas, {
            now: formatArea(it.areaAfter),
            before: formatArea(it.areaBefore),
          })
        : it.corrected.includes("shape")
          ? say.shape
          : say.facts;
    return {
      ...row(it, note),
      detail:
        keepers.length > 0
          ? fill(say.withoutShared, { names: list.format(keepers.map(nameAt)) })
          : undefined,
    };
  });
  const isAdded = new Set(groups.added.map(idOf));
  const added = [
    ...groups.added.map((change) => {
      const id = idOf(change);
      const asks = facts[id]?.blockers.includes("no-type");
      const types = asks
        ? facts[id]?.factsTaken.map((it) => it.type)
        : undefined;
      return { change, note: kindOf(change), types, kept: true };
    }),
    ...[...cleared]
      .filter(([id]) => !isAdded.has(id) && facts[id]?.mark === "left-out")
      .map(([, { change, type }]) => ({
        change,
        note: kindOf(change, type),
        types: undefined,
        kept: false,
      })),
  ]
    // The plots first. A row stays where it is when its box is cleared.
    .sort(
      ({ change: a }, { change: b }) =>
        Number(a.mark !== "plot") - Number(b.mark !== "plot") ||
        (a.place ?? 0) - (b.place ?? 0),
    )
    .map(({ change, note, types, kept }): AddedRow => ({
      ...row(change, note),
      types,
      kept: hasOneScreen ? kept : undefined,
    }));
  const gone = (it: SiteChange) =>
    row(it, kindOf(it, w.land[it.id ?? ""]?.type));
  const removed = groups.removed.map(gone);
  const dropped = groups.dropped.map(gone);
  const unchanged = groups.unchanged.map((it) => ({
    ...row(it, kindOf(it)),
    removable: facts[idOf(it)]?.removable,
  }));
  const { before, after } = draft.changes?.plotSetback ?? {};
  const plotSetbackChange =
    before &&
    after &&
    fill(say.areas, {
      now: formatSetback(after.value),
      before: formatSetback(before.value),
    });
  const fix = [
    ...toSolve.map((it) => ({
      id: OVERLAP + pairOf(it),
      name: overlapQuestion({
        overlap: it,
        nameOf: nameAt,
      }).title,
      note: formatArea(it.area),
    })),
    ...groups.fix.map((place) => {
      const id = String(place);
      return { id, name: nameOf(byId.get(id), id) };
    }),
  ];

  const reason =
    draft.readiness.blockers
      .flatMap(({ kind, count, tooMuchLand }) => {
        switch (kind) {
          case "open-defect":
          case "no-type":
            return [plural(count, say.reason[kind])];
          case "plots-overlap":
            // Its count is the plots, and the user solves overlaps.
            return [plural(toSolve.length, say.reason[kind])];
          case "no-plot":
            return [say.reason[kind]];
          case "too-much-land":
            return tooMuchLand
              ? [fill(say.reason[kind], tooMuchLandWords(tooMuchLand))]
              : [];
          case "out-of-date":
            return [];
        }
      })
      .join(" ") || undefined;

  /** Opens the row of what was chosen on the map. */
  const choose = (id: string | undefined, others?: readonly string[]) => {
    select(id === undefined ? [] : [id], others);
    const group = (
      [
        ["corrected", corrected],
        ["added", added],
        ["removed", removed],
        ["dropped", dropped],
        ["unchanged", unchanged],
      ] as const
    ).find(([, rows]) => rows.some((it) => it.id === id))?.[0];
    if (group && !open.includes(group)) setOpen([...open, group]);
  };
  /** Shows shapes on the map, which a phone's panel may cover. */
  const show = (ids: readonly string[]) => {
    setCovers(false);
    select(ids);
    map.current?.zoomTo(ids);
  };

  /** Matches the plot or obstacle whose row is open with another shape, or with none. */
  const rematch = (_: string, chosen: string | undefined) => {
    if (matching?.id === undefined) return;
    const { id, place } = matching;
    void w.change(
      (version) =>
        chosen === undefined
          ? markAsNew({ ...w.ref, version, place: place ?? 0 })
          : confirmMatch({
              ...w.ref,
              version,
              place: Number(chosen),
              id,
            }),
      // The plot or obstacle is drawn by its new shape now.
      () => choose(chosen ?? removedId(id)),
    );
  };
  /** Leaves out what the file adds, or takes it back as it was. */
  const keep = (id: string, kept: boolean) => {
    const change = groups.added.find((it) => idOf(it) === id);
    const was = cleared.get(id);
    if (!kept && change)
      setCleared(new Map(cleared).set(id, { change, type: typeOf(id) }));
    const mark = kept ? (was?.change.mark ?? "obstacle") : "left-out";
    void w.change((version) =>
      markShapes({
        ...w.ref,
        version,
        selection: { places: [Number(id)] },
        mark,
        ...(mark === "obstacle" && was?.type ? { type: was.type } : {}),
      }),
    );
  };

  if (overlapping) return { ...overlapping, reason, closeUp: true };

  const defect =
    fixing !== undefined && groups.fix.includes(Number(fixing))
      ? defectQuestion(w, fixing)
      : undefined;
  if (fixing !== undefined && defect) {
    const looked =
      defect.answers.find((it) => it.id === look) ?? defect.answers[0];
    const close = () => {
      setFixing(undefined);
      setLook(undefined);
    };
    return {
      reason,
      screen: `fix-${fixing}`,
      focus: [fixing],
      closeUp: true,
      panel: (
        <ChoiceStep
          key={fixing}
          title={defect.title}
          body={defect.body}
          label={question.options}
          choices={defect.answers}
          onLook={setLook}
          onAnswer={(chosen) => {
            const answer = defect.answers.find((it) => it.id === chosen);
            if (answer) void w.change(answer.change, close);
          }}
          back={{ label: words.wizard.back, onClick: close }}
          pending={w.pending}
        />
      ),
      map: { selectedIds: [fixing], preview: looked.preview },
    };
  }

  const match: MatchOptions | undefined = matching && {
    value: matching.place === undefined ? undefined : String(matching.place),
    shapes:
      read?.land === land && read?.version === version
        ? choices(w, read.candidates, matching.place)
        : undefined,
  };

  return {
    reason,
    screen: "changes",
    onEscape: only === undefined ? undefined : () => select([]),
    covers,
    onCoversChange: setCovers,
    focus: w.shapes.filter((it) => it.use === "plot").map((it) => it.id),
    panel: (
      <ChangesStep
        words={words}
        area={draft.areaOfPlots && formatArea(draft.areaOfPlots)}
        areaBefore={w.from && formatArea(w.from.area)}
        plotSetback={{
          setback: setbackShown(draft.plotSetback, draft.plotSetbackToCheck),
          limit: w.limits.setback,
          onChange: (distance) =>
            w.change((version) =>
              givePlotSetback({
                ...w.ref,
                version,
                setback: givenSetback(distance),
              }),
            ),
        }}
        plotSetbackChange={plotSetbackChange}
        buildable={buildable.panel}
        reason={reason && <WithEmail>{reason}</WithEmail>}
        fix={fix}
        onFix={(id) => {
          if (id.startsWith(OVERLAP))
            setAsking({ pair: id.slice(OVERLAP.length) });
          else setFixing(id);
        }}
        corrected={corrected}
        added={added}
        onKeep={hasOneScreen ? keep : undefined}
        onType={(id, obstacleType) => {
          const shape = byId.get(id);
          if (shape)
            void w.change((version) =>
              describeShape({
                ...w.ref,
                version,
                place: Number(id),
                ...descriptionOf(w.shapeNow(shape), { obstacleType }),
              }),
            );
        }}
        removed={removed}
        dropped={dropped}
        unchanged={unchanged}
        onRemove={(id) => {
          const name = unchanged.find((it) => it.id === id)?.name ?? "";
          void w.change(
            (version) =>
              removeObstacle({ ...w.ref, version, place: Number(id) }),
            () => w.say(fill(obstacles.byHand.removed, { name }), "last"),
          );
        }}
        open={open}
        onOpenChange={setOpen}
        selectedIds={selected}
        onSelect={(id) => {
          if (id === undefined) return select([]);
          // Land that this file does not have is somewhere else on the map.
          const isAway =
            !hasOneScreen &&
            [...removed, ...dropped].some((it) => it.id === id);
          if (isAway) return show([id]);
          select([id]);
          map.current?.show(id);
        }}
        match={match}
        onMatch={hasOneScreen ? rematch : undefined}
        notices={noticesOf(w, show, onObstacles)}
        repairs={repairs}
        overlaps={solved}
        onOverlap={(pair) => setAsking({ pair })}
        onRepair={(id) => show([placeOf(id)])}
        onUndoRepair={(id) =>
          void w.change((version) =>
            undoRepair({
              ...w.ref,
              version,
              place: Number(placeOf(id)),
              defect: id.slice(id.indexOf(":") + 1),
            }),
          )
        }
        onLand={hasOneScreen ? () => w.go("boundary") : undefined}
        onObstacles={hasOneScreen ? () => onObstacles("all") : undefined}
        card={
          only !== undefined && selected.length === 1
            ? shapeCard({
                id: only,
                also,
                onLook: choose,
                onClose: () => {
                  select([]);
                  map.current?.focus();
                },
                find: (id) => byId.get(id),
                facts,
                is: (it) =>
                  it.use === "obstacle"
                    ? {
                        state: obstacleState(it),
                        link: {
                          label: words.card.obstacle.details,
                          onClick: () => onObstacles({ id: it.id }),
                        },
                      }
                    : {
                        state:
                          it.use === "plot"
                            ? words.card.land.chosen
                            : words.card.obstacle.unused,
                      },
              })
            : undefined
        }
      />
    ),
    map: {
      ...buildable.map,
      shapes: onMap,
      view: w.from ? "changes" : "use",
      selectedIds: selected,
      onSelectedIdsChange: ([id], others) => choose(id, others),
    },
  };
}

/** The shapes to choose from. Those with the same name say their size too. */
function choices(
  w: Wizard,
  candidates: readonly MatchCandidate[],
  current: number | undefined,
) {
  const found = closestShapes(candidates, current, CHOICES).map((place) => {
    const id = String(place);
    const shape = w.byId.get(id);
    const read = w.facts[id];
    // A matched shape has the name of its plot or obstacle, so the file's name says which it is.
    const name = read?.match
      ? read.nameInFile || fill(question.unnamed, { number: place })
      : nameOf(shape, id);
    return { id, name, size: shape && sizeOf(shape) };
  });
  return found.map(({ id, name, size }) => ({
    id,
    name:
      size && found.some((it) => it.id !== id && it.name === name)
        ? [name, size].join(words.details.head.separator)
        : name,
  }));
}

/** What the user can look at before Save, each in a sentence. */
function noticesOf(
  w: Wizard,
  show: (ids: readonly string[]) => void,
  onObstacles: (what: Shown) => void,
): NonNullable<ChangesStepProps["notices"]> {
  const { draft, facts } = w;
  const count = (kind: string) =>
    draft.readiness.notices.find((it) => it.kind === kind)?.count ?? 0;
  const notice = check.notice;
  return [
    ...(count("split-plot") > 0
      ? [
          {
            id: "split-plot",
            kind: "split-plot" as const,
            text: plural(count("split-plot"), notice["split-plot"]),
            onClick: () => show(placesWith(facts, "split-plot")),
          },
        ]
      : []),
    ...draft.linesToCheck.map((place) => {
      const id = String(place);
      return {
        id,
        kind: "line-to-check" as const,
        text: [
          nameOf(w.byId.get(id), id),
          facts[id]?.voltageToCheck === "not-known"
            ? obstacles.missing["not-known"]
            : obstacles.missing.voltage,
        ].join(words.details.head.separator),
        onClick: () => onObstacles({ id }),
      };
    }),
    ...(draft.plotSetbackToCheck
      ? [
          {
            id: PLOT_SETBACK,
            kind: "setback-to-check" as const,
            text: notice.plotSetback,
            isPlotSetback: true,
          },
        ]
      : []),
    ...placesWith(facts, "setback-to-check").map((id) => ({
      id: `setback-${id}`,
      shape: id,
      kind: "setback-to-check" as const,
      text: [nameOf(w.byId.get(id), id), obstacles.missing.setback].join(
        words.details.head.separator,
      ),
      onClick: () =>
        // The import has no field for the setback of 1 plot.
        facts[id]?.mark === "plot" ? show([id]) : onObstacles({ id }),
    })),
    ...(draft.notShown.length > 0
      ? [
          {
            id: "not-shown",
            kind: "not-shown" as const,
            text: plural(draft.notShown.length, words.summary.hidden),
          },
        ]
      : []),
    ...(count("beside-plot") > 0
      ? [
          {
            id: "beside-plot",
            kind: "beside-plot" as const,
            text: plural(count("beside-plot"), say.beside),
            onClick: () => show(placesWith(facts, "beside-plot")),
          },
        ]
      : []),
    ...(count("unmarked") > 0
      ? [
          {
            id: "unmarked",
            kind: "unmarked" as const,
            text: plural(count("unmarked"), notice.unmarked),
            // The only one is looked at when the list opens.
            onClick: () =>
              onObstacles({
                lookAt:
                  count("unmarked") === 1
                    ? placesWith(facts, "unmarked")[0]
                    : undefined,
              }),
          },
        ]
      : []),
  ];
}

/** The shape that a repair is in. */
export const placeOf = (id: string) => id.slice(0, id.indexOf(":"));

/** What the import repaired by itself in the shapes that the site gets. */
export function repairsOf(w: Pick<Wizard, "shapes" | "facts">): MadeRepair[] {
  return w.shapes.flatMap((shape) => {
    const facts = w.facts[shape.id];
    if (!facts || (shape.use !== "plot" && shape.use !== "obstacle")) return [];
    const made = facts.defects.filter((it) => it.state === "repaired");
    const name = nameOf(shape, shape.id);
    return fixesOf({ ...facts, defects: made }).flatMap((fix) =>
      fix.kind === "repair-done"
        ? [
            {
              id: `${shape.id}:${fix.defect}`,
              text:
                fix.repair?.kind === "gap"
                  ? fill(check.repairs.gap, {
                      name,
                      gap: formatLength({ value: fix.repair.gap, unit: "m" }),
                    })
                  : fix.repair?.kind === "loop"
                    ? fill(check.repairs.loop, {
                        name,
                        area: formatArea({
                          value: fix.repair.area,
                          unit: "m2",
                        }),
                      })
                    : fill(check.repairs.hole, { name }),
            },
          ]
        : [],
    );
  });
}
