import { type ReactNode, useMemo, useState } from "react";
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
import type { ShapeCardAction } from "@solarlayout/ui/site/shape-card";
import { type ShapeChoosing, ShapeList } from "@solarlayout/ui/site/shape-list";
import { formatSetback } from "@solarlayout/ui/site/size";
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
import { useMapChoosing } from "./use-map-choosing";
import { useTicks } from "./use-ticks";

const NONE: readonly string[] = [];
const words = messages.site;
const { card } = words;
const { boundary, obstacles: say, changes, check, choose } = words.wizard;
const TYPES = Object.entries(words.shape.type) as [ObstacleType, string][];

/** What a line lacks, by the API's reason to check its voltage. */
const voltageMissing = (reason: VoltageToCheck | undefined) =>
  reason &&
  (reason === "not-known" ? say.missing["not-known"] : say.missing.voltage);

/** What an obstacle is on the site, with the setback that the API gives it. */
export const obstacleState = ({ setback }: SiteShape) =>
  setback
    ? fill(card.obstacle.setback, { value: formatSetback(setback.distance) })
    : card.obstacle.marked;

/** The bar's button. */
const goOn = (onClick: () => void) => ({ label: boundary.next, onClick });

/** All the shapes to mark from, perhaps with 1 of them looked at, or the details of 1 obstacle. */
export type Shown = "all" | { lookAt: string | undefined } | { id: string };

/** Step 2: what stands on the land. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle for the last step, which it goes back to, or the file's shapes to mark more. */
  show: (what: Shown) => void;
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
  const choosing = useMapChoosing(w);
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
    return (
      voltageMissing(voltageToCheck) ??
      (shape.setback?.toCheck ? say.missing.setback : undefined)
    );
  };
  const edit = (id: string) => {
    setAsked(false);
    setEditing(id);
  };
  const toDetails = (id: string): ShapeCardAction => ({
    label: card.obstacle.details,
    onClick: () => edit(id),
  });
  const show = (what: Shown) => {
    setAsked(what !== "all");
    setEditing(typeof what === "object" && "id" in what ? what.id : undefined);
    if (what === "all" || "lookAt" in what) setScreen("mark");
    if (what !== "all" && "lookAt" in what && what.lookAt)
      w.look.lookOn("mark-obstacles", what.lookAt);
  };
  const toChanges = {
    label: w.corrected ? changes.back : check.back,
    onClick: () => {
      setAsked(false);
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

  // The map draws thousands of shapes again only when what it shows changes.
  const withoutCleared = useMemo(() => {
    const gone = new Set(cleared);
    return w.onMap.map((it): SiteShape =>
      gone.has(it.id) ? { ...it, use: "unmarked" } : it,
    );
  }, [w.onMap, cleared]);
  const byPlace = useMemo(
    () => new Map(w.suggestion.obstacles.map((it) => [String(it.place), it])),
    [w.suggestion],
  );
  const asSuggested = useMemo(() => {
    const out = new Set(refused);
    return w.onMap.map((it): SiteShape => {
      const found = byPlace.get(it.id);
      if (!found) return it;
      if (out.has(it.id)) return { ...it, use: "unmarked" };
      return { ...it, use: "obstacle", obstacleType: found.type };
    });
  }, [w.onMap, byPlace, refused]);
  const suggestedById = useMemo(
    () => new Map(asSuggested.map((it) => [it.id, it])),
    [asSuggested],
  );
  /** What is chosen to mark, drawn as the obstacles that it will be. */
  const withPicked = useMemo(() => {
    const picked = new Set(selected);
    return w.onMap.map((it): SiteShape =>
      picked.has(it.id) ? { ...it, use: "obstacle", obstacleType: type } : it,
    );
  }, [w.onMap, selected, type]);
  const leaveOut = (it: SiteShape) =>
    void w.change((version) =>
      markShapes({
        ...w.ref,
        version,
        selection: { places: [Number(it.id)] },
        mark: "left-out",
      }),
    );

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
    const looking = w.look.on("obstacle-groups");
    const clear = (id: string, isOut: boolean) =>
      setCleared(isOut ? [...cleared, id] : cleared.filter((it) => it !== id));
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
      onEscape: looking.id === undefined ? undefined : looking.close,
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
          lookedAtId={looking.id}
          onLook={looking.show}
          card={looking.card({
            find: (id) => w.byId.get(id),
            facts,
            is: (it) => {
              if (it.use !== "obstacle") return { state: usedAs(it) };
              // One that was added by hand is removed in its row.
              if (facts[it.id]?.removable)
                return { state: obstacleState(it), link: toDetails(it.id) };
              const isOut = cleared.includes(it.id);
              return {
                state: isOut ? card.obstacle.gone : obstacleState(it),
                action: {
                  label: isOut ? card.obstacle.back : card.obstacle.out,
                  onClick: () => void clear(it.id, !isOut),
                },
                link: isOut ? undefined : toDetails(it.id),
              };
            },
          })}
          onMore={() => {
            if (cleared.length === 0) return show("all");
            markMoreAfter(leaveOutCleared);
          }}
          pending={w.pending}
        />
      ),
      map: { shapes: withoutCleared, ...looking.map },
    };
  }

  if (waiting && screen === undefined) {
    const out = new Set(refused);
    const looking = w.look.on("suggested-obstacles");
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
      onEscape: looking.id === undefined ? undefined : looking.close,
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
          lookedAtId={looking.id}
          onLook={looking.show}
          card={looking.card({
            find: (id) => suggestedById.get(id),
            facts,
            is: (it) => {
              if (!byPlace.has(it.id))
                return {
                  state: it.use === "obstacle" ? obstacleState(it) : usedAs(it),
                };
              const isOut = out.has(it.id);
              return {
                state: isOut ? card.obstacle.gone : card.obstacle.chosen,
                action: {
                  label: isOut ? card.obstacle.back : card.obstacle.out,
                  onClick: () =>
                    void setRefused(
                      isOut
                        ? refused.filter((id) => id !== it.id)
                        : [...refused, it.id],
                    ),
                },
              };
            },
          })}
          onMore={() => markMoreAfter(accept)}
          onBack={count > 0 ? () => setKept(false) : undefined}
          pending={w.pending}
        />
      ),
      map: {
        shapes: asSuggested,
        ...looking.map,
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
    selected.length === 0 && (w.corrected || isAsked)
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
                        choosing.swept(),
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
  const looking = w.look.on("mark-obstacles");
  return {
    show,
    screen: "mark-obstacles",
    ticks: marking.steps,
    onEscape: looking.id === undefined ? undefined : looking.close,
    closeUp: looking.isChoosing,
    focus,
    primary:
      selected.length > 0 || waiting || w.corrected || isAsked
        ? undefined
        : goOn(next),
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
        }}
        lookedAtId={looking.id}
        onLook={looking.show}
        card={looking.card({
          find: (id) => w.byId.get(id),
          facts,
          is: (it) => {
            if (it.use === "plot") return { state: usedAs(it) };
            if (it.use === "obstacle")
              return {
                state: obstacleState(it),
                action: facts[it.id]?.removable
                  ? undefined
                  : {
                      label: card.obstacle.out,
                      onClick: () => leaveOut(it),
                    },
                link: toDetails(it.id),
              };
            const isTicked = selected.includes(it.id);
            return {
              state: isTicked ? card.obstacle.picked : card.obstacle.unused,
              action: {
                label: isTicked ? card.takeOut : card.obstacle.take,
                onClick: () =>
                  void choice(
                    isTicked
                      ? selected.filter((id) => id !== it.id)
                      : [...selected, it.id],
                  ),
              },
            };
          },
        })}
        link={
          w.corrected || isAsked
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
      shapes: withPicked,
      ...looking.map,
      ...choosing.onMap({
        look: looking,
        find: (id) => w.byId.get(id),
        ticked: selected,
        ticks: marking.steps,
        canTick: isFree,
        onTicked: choice,
      }),
    },
  };
}

/** What a shape that is no obstacle is on the site. */
const usedAs = ({ use }: SiteShape) =>
  use === "plot" ? card.obstacle.plot : card.obstacle.unused;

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
  lookedAtId,
  onLook,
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
  lookedAtId: string | undefined;
  onLook: (id: string) => void;
  card: ReactNode;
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
          lookedAtId={lookedAtId}
          onLook={onLook}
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
