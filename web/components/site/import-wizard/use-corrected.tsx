import { type RefObject, useEffect, useMemo, useState } from "react";
import {
  type AddedRow,
  type ChangeGroupId,
  type ChangeRow,
  ChangesStep,
  type ChangesStepProps,
  ChoiceStep,
  type MatchOptions,
} from "@solarlayout/ui/site/import-wizard";
import type {
  ObstacleType,
  SiteMapHandle,
} from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { changeGroups, closestShapes } from "@/application/site/corrected-file";
import { removedId, withChanges } from "@/application/site/shapes";
import { descriptionOf, formatArea } from "@/application/site/view";
import {
  confirmMatch,
  describeShape,
  markAsNew,
  markShapes,
  matchCandidates,
  removeObstacle,
  undoRepair,
} from "@/components/site/actions";
import type { MatchCandidate, NoticeKind, SiteChange } from "@/domain/site";
import { messages } from "@/lib/messages";
import { defectQuestion } from "./questions";
import { nameOf, sizeOf, type Stage, type Wizard } from "./stage";
import { placeOf, repairsOf } from "./use-check";

const words = messages.site;
const { changes: say, check, obstacles, question } = words.wizard;

/** How many shapes a plot or obstacle is chosen from: as many as a short list holds. */
const CHOICES = 7;

const NOTHING_TO_FIX = { areasToFix: [], plotsToFix: [], questionsOpen: [] };

/** What the map calls the plot or obstacle that a change is about. */
const idOf = ({ place, id }: SiteChange) =>
  place === undefined ? removedId(id ?? "") : String(place);

/**
 * A corrected file of the site's own land: what it changes, in groups. The
 * screens that only the user can answer open from it, and come back to it.
 */
export function useCorrected(
  w: Wizard,
  {
    map,
    onObstacles,
  }: {
    map: RefObject<SiteMapHandle | null>;
    onObstacles: (what: "all" | { id: string }) => void;
  },
): Stage & {
  /** Why it cannot be saved. Undefined once it can. */
  reason: string | undefined;
} {
  const { draft, facts, byId } = w;
  const [open, setOpen] = useState<readonly ChangeGroupId[]>(["fix"]);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [covers, setCovers] = useState(true);
  const [fixing, setFixing] = useState<string>();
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
    () => withChanges(w.onMap, w.changes, w.land),
    [w.onMap, w.changes, w.land],
  );
  const repairs = useMemo(
    () => repairsOf({ shapes: w.shapes, facts }),
    [w.shapes, facts],
  );

  // The row that is open says which shapes could be it.
  const [only] = selected;
  const matching = [...groups.corrected, ...groups.removed].find(
    (it) => idOf(it) === only,
  );
  const land = matching?.id;
  const { id: importId, version } = draft;
  useEffect(() => {
    if (land === undefined) return;
    let isLate = false;
    void matchCandidates({ importId, landId: land }).then((found) => {
      if (found && !isLate)
        setRead({ land, version, candidates: found.candidates });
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
  const corrected = groups.corrected.map((it) =>
    row(
      it,
      it.areaBefore && it.areaAfter
        ? fill(say.areas, {
            now: formatArea(it.areaAfter),
            before: formatArea(it.areaBefore),
          })
        : it.corrected.includes("shape")
          ? say.shape
          : say.facts,
    ),
  );
  const isAdded = new Set(groups.added.map(idOf));
  const added: AddedRow[] = [
    ...groups.added.map((it): AddedRow => {
      const id = idOf(it);
      const asks = facts[id]?.blockers.includes("no-type");
      return {
        ...row(it, kindOf(it)),
        kept: true,
        types: asks ? facts[id]?.factsTaken.map((one) => one.type) : undefined,
      };
    }),
    ...[...cleared]
      .filter(([id]) => !isAdded.has(id) && facts[id]?.mark === "left-out")
      .map(([, { change, type }]): AddedRow => ({
        ...row(change, kindOf(change, type)),
        kept: false,
      })),
  ].sort((a, b) => Number(a.id) - Number(b.id));
  const removed = groups.removed.map((it) => row(it));
  const unchanged = groups.unchanged.map((it) => ({
    ...row(it, kindOf(it)),
    removable: facts[idOf(it)]?.removable,
  }));
  const fix = groups.fix.map((place) => {
    const id = String(place);
    return { id, name: nameOf(byId.get(id), id) };
  });

  const reason =
    draft.readiness.blockers
      .flatMap(({ kind, count }) => {
        switch (kind) {
          case "open-defect":
          case "no-type":
            return [plural(count, say.reason[kind])];
          case "no-plot":
            return [say.reason[kind]];
          case "out-of-date":
            return [];
        }
      })
      .join(" ") || undefined;

  /** Opens the row of what was chosen on the map. */
  const choose = (id: string | undefined) => {
    setSelected(id === undefined ? [] : [id]);
    const group = (
      [
        ["corrected", corrected],
        ["added", added],
        ["removed", removed],
        ["unchanged", unchanged],
      ] as const
    ).find(([, rows]) => rows.some((it) => it.id === id))?.[0];
    if (group && !open.includes(group)) setOpen([...open, group]);
  };
  /** Shows shapes on the map, which a phone's panel may cover. */
  const show = (ids: readonly string[]) => {
    setCovers(false);
    setSelected(ids);
    map.current?.zoomTo(ids);
  };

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
    covers,
    onCoversChange: setCovers,
    focus: w.shapes.filter((it) => it.use === "plot").map((it) => it.id),
    panel: (
      <ChangesStep
        words={words}
        area={draft.areaOfPlots && formatArea(draft.areaOfPlots)}
        areaBefore={w.from ? formatArea(w.from.area) : ""}
        reason={reason}
        fix={fix}
        onFix={setFixing}
        corrected={corrected}
        added={added}
        onKeep={(id, kept) => {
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
        }}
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
        leftOut={
          draft.droppedObstacles
            ? plural(draft.droppedObstacles, obstacles.byHand.leftOut)
            : undefined
        }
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
        onSelect={(id) => setSelected(id === undefined ? [] : [id])}
        match={match}
        onMatch={(_, chosen) => {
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
        }}
        notices={noticesOf(w, show, onObstacles)}
        repairs={repairs}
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
        onLand={() => w.go("boundary")}
        onObstacles={() => onObstacles("all")}
      />
    ),
    map: {
      shapes: onMap,
      view: "changes",
      selectedIds: selected,
      onSelectedIdsChange: ([id]) => choose(id),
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
    // A matched shape has the name of its plot or obstacle, so its number says which it is.
    const name =
      place === current
        ? fill(question.unnamed, { number: place })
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

/** What is good to know, each in a sentence. */
function noticesOf(
  w: Wizard,
  show: (ids: readonly string[]) => void,
  onObstacles: (what: { id: string }) => void,
): NonNullable<ChangesStepProps["notices"]> {
  const { draft, facts } = w;
  const count = (kind: string) =>
    draft.readiness.notices.find((it) => it.kind === kind)?.count ?? 0;
  const placesWith = (kind: NoticeKind) =>
    Object.keys(facts).filter((id) => facts[id]?.notices.includes(kind));
  const notice = check.notice;
  return [
    ...(draft.overlaps.length > 0
      ? [
          {
            id: "overlap",
            kind: "overlap" as const,
            text: plural(draft.overlaps.length, notice.overlap),
            onClick: () =>
              show(draft.overlaps.flatMap((it) => it.places.map(String))),
          },
        ]
      : []),
    ...(count("split-plot") > 0
      ? [
          {
            id: "split-plot",
            kind: "split-plot" as const,
            text: plural(count("split-plot"), notice["split-plot"]),
            onClick: () => show(placesWith("split-plot")),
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
            onClick: () => show(placesWith("beside-plot")),
          },
        ]
      : []),
  ];
}
