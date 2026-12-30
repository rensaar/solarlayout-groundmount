import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Field, Icon, Select } from "@rensaar/ui";
import {
  LeftOutNote,
  type ObstacleGroup,
  ObstacleGroupsStep,
  type ObstacleGroupsStepProps,
  StepPanel,
  type StepPanelProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import {
  NameField,
  ObstacleFacts,
  type ShapeFacts,
  typesOfAny,
} from "@solarlayout/ui/site/shape-details";
import { type ShapeChoosing, ShapeList } from "@solarlayout/ui/site/shape-list";
import { groupsOf as inGroups } from "@solarlayout/ui/site/edit-site";
import type {
  ObstacleType,
  SiteShape,
  VoltageToCheck,
} from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { selectionOf } from "@/application/site/selection";
import {
  descriptionOf,
  formatArea,
  formatLength,
  formatVoltage,
} from "@/application/site/view";
import {
  acceptObstacles,
  checkObstacles,
  describeShape,
  markShapes,
  removeObstacle,
} from "@/components/site/actions";
import type { SiteChange } from "@/domain/site";
import { messages } from "@/lib/messages";
import { nameOf, type Stage, type Wizard, sizeOf } from "./stage";
import { useSweep } from "./use-boundary";
import { useTicks } from "./use-ticks";

const NONE: readonly string[] = [];
const words = messages.site;
const { boundary, obstacles: say, changes, choose } = words.wizard;
const TYPES = Object.entries(words.shape.type) as [ObstacleType, string][];

/** What a line lacks, by the API's reason to check its voltage. */
const voltageMissing = (reason: VoltageToCheck | undefined) =>
  reason &&
  (reason === "not-known" ? say.missing["not-known"] : say.missing.voltage);

/** The bar's button. */
const goOn = (onClick: () => void) => ({ label: boundary.next, onClick });

/** Step 2: what stands on the land. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle for the last step, which it goes back to, or the file's shapes to mark more. */
  show: (what: "all" | { id: string }) => void;
} {
  const { draft, shapes, facts } = w;
  /** The list of the marked obstacles, or the file's shapes to mark. Until the user picks one, the draft says which. */
  const [screen, setScreen] = useState<"list" | "mark">();
  /** The user went through the marked obstacles, which come before the suggested ones. */
  const [kept, setKept] = useState(false);
  // What the user cleared stays cleared when this step is opened again.
  const refusing = useTicks<string>(NONE, { key: draft.version, stays: true });
  const { ids: refused, choose: setRefused } = refusing;
  const [editing, setEditing] = useState<string>();
  /** The last step sent the user here, and takes them back. */
  const [isAsked, setAsked] = useState(false);
  const [chosenType, setType] = useState<ObstacleType>();
  const isFree = (id: string) => {
    const use = w.byId.get(id)?.use;
    return use !== "plot" && use !== "obstacle";
  };
  const marking = useTicks<string>(NONE, { has: isFree });
  const { ids: selected, choose: tick, saved: ticksSaved } = marking;
  const choice = (ids: readonly string[]) => tick(ids.filter(isFree));
  // All of them without a selection, as the type can come first, and for shapes
  // that can be no obstacle, as the refusal then says why.
  const types = useMemo(() => {
    const fit = typesOfAny(selected.flatMap((id) => w.byId.get(id) ?? []));
    return fit.size > 0 ? TYPES.filter(([it]) => fit.has(it)) : TYPES;
  }, [selected, w.byId]);
  const type = types.some(([it]) => it === chosenType) ? chosenType : undefined;
  const sweep = useSweep(w, selected, choice);
  const inFile = useMemo(
    () => shapes.filter((it) => it.use === "obstacle"),
    [shapes],
  );
  const { byHand } = w;
  const count = inFile.length + byHand.length;
  // What was cleared stays so while another obstacle is removed or corrected.
  const clearing = useTicks<string>(NONE, {
    key: useMemo(() => inFile.map((it) => it.id).join(), [inFile]),
  });
  const { ids: cleared, choose: setCleared, saved: clearedSaved } = clearing;
  const leftOut = draft.droppedObstacles
    ? plural(
        draft.droppedObstacles,
        byHand.length > 0 ? say.byHand.more : say.byHand.leftOut,
      )
    : undefined;
  const remove = ({ id, name }: SiteShape) =>
    w.change(
      (version) => removeObstacle({ ...w.ref, version, place: Number(id) }),
      () => w.say(fill(say.byHand.removed, { name }), "last"),
    );
  const missing = (shape: SiteShape) => {
    const { blockers = [], voltageToCheck } = facts[shape.id] ?? {};
    if (blockers.includes("no-type")) return say.missing["no-type"];
    return voltageMissing(voltageToCheck);
  };
  const edit = (id: string) => {
    setAsked(false);
    setEditing(id);
  };
  const show = (what: "all" | { id: string }) => {
    setAsked(what !== "all");
    setEditing(what === "all" ? undefined : what.id);
    if (what === "all") setScreen("mark");
  };
  const toChanges = {
    label: changes.back,
    onClick: () => {
      setEditing(undefined);
      setScreen(undefined);
      w.go();
    },
  };
  const focus = shapes.filter((it) => it.use === "plot").map((it) => it.id);
  const checked = draft.progress?.obstaclesChecked === true;
  const waiting = draft.progress?.obstaclesSuggested === true;
  const next = () => {
    setScreen(undefined);
    if (waiting) return setKept(true);
    if (checked) return w.go();
    w.change(
      (version) => checkObstacles({ ...w.ref, version }),
      () => w.go(),
    );
  };

  const shape = editing === undefined ? undefined : w.byId.get(editing);
  const isByHand = shape && facts[shape.id]?.removable === true;
  if (shape?.use === "obstacle") {
    const name = nameOf(shape, shape.id);
    const { length, area } = shape;
    const body =
      length !== undefined
        ? fill(say.editor.length, {
            size: formatLength({ value: length, unit: "m" }),
          })
        : area !== undefined
          ? fill(say.editor.area, {
              size: formatArea({ value: area, unit: "m2" }),
            })
          : say.editor.saved;
    const describe = (changed: ShapeFacts) =>
      w.change((version) =>
        describeShape({
          ...w.ref,
          version,
          place: Number(shape.id),
          ...descriptionOf(w.shapeNow(shape), changed),
        }),
      );
    return {
      show,
      screen: `obstacle-${shape.id}`,
      focus: [shape.id],
      panel: (
        <StepPanel
          title={name}
          body={body}
          primary={{
            label: say.editor.done,
            onClick: () => {
              if (w.corrected || isAsked) return toChanges.onClick();
              setEditing(undefined);
            },
          }}
        >
          {isByHand ? (
            <NameField
              key={`name-${shape.id}`}
              shape={shape}
              onChange={describe}
              words={words}
            />
          ) : null}
          <ObstacleFacts
            limits={w.limits}
            key={`facts-${shape.id}`}
            words={words}
            shapes={[shape]}
            onChange={describe}
          />
          {isByHand ? (
            <div>
              <Button
                variant="danger-secondary"
                onClick={() => {
                  setEditing(undefined);
                  if (w.corrected || isAsked) toChanges.onClick();
                  remove(shape);
                }}
              >
                <Icon icon={Trash2} />
                {words.edit.remove}
              </Button>
            </div>
          ) : null}
        </StepPanel>
      ),
      map: { selectedIds: [shape.id] },
    };
  }

  /** Opens the file's shapes to mark more, once they show what [save] saves. That may finish this step, which stays open. */
  const markMoreAfter = (save: (then: () => void) => void) => {
    w.go("obstacles");
    save(() => show("all"));
  };
  /** Saves what the user cleared in the list, so that the next screen shows it so. */
  const leaveOutCleared = (then: () => void) =>
    w.change(
      (version) =>
        markShapes({
          ...w.ref,
          version,
          selection: { places: cleared.map(Number) },
          mark: "left-out",
        }),
      () => {
        clearedSaved(cleared);
        then();
      },
    );

  // The marked obstacles come first, then the suggested ones.
  const isListFirst = !(kept && waiting);
  if (
    count > 0 &&
    (screen === "list" || (screen === undefined && isListFirst))
  ) {
    const gone = new Set(cleared);
    const changeOf = new Map(
      w.changes.map((it) => [String(it.place), it.kind]),
    );
    const asBefore = w.changes.every(
      (it) => it.mark !== "obstacle" || it.kind === "unchanged",
    );
    const heading = w.from
      ? {
          title: say.again.title,
          body:
            byHand.length > 0
              ? inFile.length > 0
                ? say.byHand.body
                : say.byHand.bodyAlone
              : fill(
                  asBefore
                    ? plural(inFile.length, say.again.same)
                    : say.again.changed,
                  { revision: w.from.number },
                ),
        }
      : { title: say.suggested.title, body: say.suggested.bodyShort };
    return {
      show,
      screen: "obstacle-groups",
      ticks: clearing.steps,
      focus,
      primary: goOn(() => {
        if (cleared.length === 0) return next();
        leaveOutCleared(() => {
          if (checked) next();
        });
        if (!checked) next();
      }),
      panel: (
        <ObstacleGroupsStep
          words={words}
          {...heading}
          byHand={
            byHand.length > 0
              ? {
                  shapes: byHand,
                  missing,
                  onRemove: (id) => {
                    const it = w.byId.get(id);
                    if (it) remove(it);
                  },
                }
              : undefined
          }
          leftOut={leftOut}
          groups={groupsOf(inFile, {
            changeOf: w.from && ((id) => changeOf.get(id)),
            missing,
          })}
          cleared={cleared}
          onClearedChange={setCleared}
          onOpen={edit}
          onMore={() => {
            if (cleared.length === 0) return show("all");
            markMoreAfter(leaveOutCleared);
          }}
          pending={w.pending}
        />
      ),
      map: {
        shapes: w.onMap.map((it) =>
          gone.has(it.id) ? { ...it, use: "unmarked" } : it,
        ),
        onSelectedIdsChange: ([id]) => {
          if (id && w.byId.get(id)?.use === "obstacle") edit(id);
        },
      },
    };
  }

  if (waiting && screen === undefined) {
    const out = new Set(refused);
    const byPlace = new Map(
      w.suggestion.obstacles.map((it) => [String(it.place), it]),
    );
    const asSuggested = (it: SiteShape): SiteShape => {
      const found = byPlace.get(it.id);
      if (!found) return it;
      if (out.has(it.id)) return { ...it, use: "unmarked" };
      return { ...it, use: "obstacle", obstacleType: found.type };
    };
    const suggested = [...byPlace].flatMap(([id, it]) => {
      const shape = w.byId.get(id);
      return shape ? [{ ...shape, obstacleType: it.type }] : [];
    });
    /** Saves which of them are obstacles. The next screen then shows and counts them. */
    const accept = (then: () => void) =>
      w.change(
        (version) =>
          acceptObstacles({
            ...w.ref,
            version,
            places: suggested
              .filter((it) => !out.has(it.id))
              .map((it) => Number(it.id)),
          }),
        then,
      );
    return {
      show,
      screen: "suggested-obstacles",
      ticks: refusing.steps,
      focus,
      primary: goOn(() => accept(() => w.go())),
      panel: (
        <SuggestedObstacles
          groups={groupsOf(suggested, {
            noteOf: (it) => {
              const volts = byPlace.get(it.id)?.lineVoltage;
              return volts ? formatVoltage(volts) : sizeOf(it);
            },
            missing: ({ id }) =>
              voltageMissing(byPlace.get(id)?.voltageToCheck),
          })}
          leftOut={count === 0 ? leftOut : undefined}
          cleared={refused}
          onClearedChange={setRefused}
          onMore={() => markMoreAfter(accept)}
          onBack={count > 0 ? () => setKept(false) : undefined}
          pending={w.pending}
        />
      ),
      map: {
        shapes: w.onMap.map(asSuggested),
        toggles: true,
        onSelectedIdsChange: ([id]) => {
          if (id === undefined || !byPlace.has(id)) return;
          const goesOut = !out.has(id);
          const step = setRefused(
            goesOut ? [...refused, id] : refused.filter((it) => it !== id),
          );
          if (step)
            w.say(
              fill(goesOut ? say.suggested.cleared : say.suggested.ticked, {
                name: nameOf(w.byId.get(id), id),
              }),
              step,
            );
        },
      },
    };
  }

  if (screen === undefined && count === 0 && !checked)
    return {
      show,
      screen: "no-obstacles",
      primary: goOn(next),
      focus,
      panel: (
        <StepPanel
          title={say.none.title}
          body={say.none.body}
          link={{ label: say.none.mark, onClick: () => show("all") }}
          pending={w.pending}
        />
      ),
    };

  const toSuggestions = {
    label: choose.land.suggestions,
    onClick: () => {
      setScreen(undefined);
      setKept(true);
    },
  };
  /** The way on is in the bar. Here is what is done with what is selected, and the way back to a list. */
  const primary =
    selected.length === 0 && w.corrected
      ? toChanges
      : selected.length === 0 && waiting
        ? toSuggestions
        : selected.length === 0
          ? undefined
          : {
              label: type
                ? plural(selected.length, say.mark[type])
                : say.needsType,
              disabled: type === undefined,
              onClick: () => {
                if (!type) return;
                const sent = selected.length;
                w.change(
                  (version) =>
                    markShapes({
                      ...w.ref,
                      version,
                      selection: selectionOf(
                        selected,
                        shapes,
                        draft.version,
                        sweep.swept(),
                      ),
                      mark: "obstacle",
                      type,
                    }),
                  (passed) => {
                    ticksSaved(selected);
                    w.say(plural(sent - passed, say.marked[type]), "last");
                  },
                );
              },
            };
  return {
    show,
    screen: "mark-obstacles",
    ticks: marking.steps,
    focus,
    primary:
      selected.length > 0 || waiting || w.corrected ? undefined : goOn(next),
    panel: (
      <MarkObstacles
        shapes={shapes}
        leftOut={count === 0 ? leftOut : undefined}
        selected={selected}
        onSelected={choice}
        types={types}
        type={type}
        onType={setType}
        choosing={{
          noteOf: sizeOf,
          settledAs: ({ use, obstacleType }) =>
            use === "obstacle" && obstacleType
              ? words.shape.type[obstacleType]
              : use === "plot" || use === "obstacle"
                ? words.shape.use[use]
                : undefined,
          missing,
          onOpen: (it) =>
            it.use === "obstacle" ? () => edit(it.id) : undefined,
        }}
        link={
          w.corrected
            ? selected.length > 0
              ? toChanges
              : undefined
            : waiting && selected.length > 0
              ? toSuggestions
              : waiting || count === 0
                ? undefined
                : {
                    label: plural(count, say.see),
                    onClick: () => setScreen("list"),
                  }
        }
        primary={primary}
        pending={w.pending}
      />
    ),
    map: {
      selectedIds: selected,
      onSelectedIdsChange: choice,
      onSweep: sweep.sweep,
      tools: true,
      toggles: true,
    },
  };
}

/** The obstacles that the names in the file suggest, all selected. */
function SuggestedObstacles(
  props: Omit<ObstacleGroupsStepProps, "words" | "title" | "body">,
) {
  const phone = useWizardSize() === "phone";
  const { title, body, bodyShort } = say.suggested;
  return (
    <ObstacleGroupsStep
      {...props}
      words={words}
      title={title}
      body={phone ? bodyShort : body}
    />
  );
}

function MarkObstacles({
  shapes,
  leftOut,
  selected,
  onSelected,
  types,
  type,
  onType,
  choosing,
  ...panel
}: {
  shapes: readonly SiteShape[];
  leftOut: string | undefined;
  selected: readonly string[];
  onSelected: (ids: readonly string[]) => void;
  /** The ones that the selection can be, with their names. */
  types: typeof TYPES;
  type: ObstacleType | undefined;
  onType: (type: ObstacleType) => void;
  choosing: ShapeChoosing;
} & Pick<StepPanelProps, "link" | "primary" | "pending">) {
  const phone = useWizardSize() === "phone";
  return (
    <StepPanel
      {...panel}
      title={say.title}
      body={phone ? say.bodyShort : say.body}
      fill={(heading) => (
        <ShapeList
          words={words}
          title={choose.shapes}
          shapes={shapes}
          selectedIds={selected}
          onSelectedIdsChange={onSelected}
          {...choosing}
          summary={heading}
        />
      )}
    >
      {leftOut ? <LeftOutNote>{leftOut}</LeftOutNote> : null}
      <Field label={say.type}>
        <Select
          value={type ?? ""}
          onChange={(event) => onType(event.target.value as ObstacleType)}
        >
          <option value="" disabled>
            {say.chooseType}
          </option>
          {types.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
    </StepPanel>
  );
}

/** The obstacles in the groups of Edit site. With [changeOf], each group says what the new file does to it. */
function groupsOf(
  obstacles: readonly SiteShape[],
  {
    changeOf,
    missing,
    noteOf = sizeOf,
  }: {
    changeOf?: (id: string) => SiteChange["kind"] | undefined;
    missing: (shape: SiteShape) => string | undefined;
    noteOf?: (shape: SiteShape) => string | undefined;
  },
): ObstacleGroup[] {
  const { groups } = say;
  const changesIn = (
    mine: readonly SiteShape[],
    of: NonNullable<typeof changeOf>,
  ) => {
    const count = (kind: SiteChange["kind"]) =>
      mine.filter((it) => of(it.id) === kind).length;
    const [added, corrected] = [count("added"), count("corrected")];
    const notes = [
      corrected > 0 ? plural(corrected, groups.changed) : undefined,
      added > 0 ? plural(added, groups.added) : undefined,
    ].filter(Boolean);
    return notes.length > 0
      ? notes.join(words.details.head.separator)
      : changes.groups.unchanged;
  };
  return inGroups(obstacles).map(({ group, shapes }) => ({
    id: group,
    name: words.edit.groups[group],
    note: changeOf && changesIn(shapes, changeOf),
    obstacles: shapes.map((it) => ({
      id: it.id,
      name: nameOf(it, it.id),
      note: noteOf(it),
      missing: missing(it),
    })),
  }));
}
