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
} from "@solarlayout/ui/site/shape-details";
import { type ShapeChoosing, ShapeList } from "@solarlayout/ui/site/shape-list";
import type { ObstacleType, SiteShape } from "@solarlayout/ui/site/site-map";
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
import { nameOf, type Stage, useChoice, type Wizard, sizeOf } from "./stage";
import { useSweep } from "./use-boundary";

const words = messages.site;
const { obstacles: say, choose, back } = words.wizard;
const TYPES = Object.entries(words.shape.type) as [ObstacleType, string][];

/** The order of the groups. */
const GROUPS = [
  "transmission-line",
  "road",
  "stream",
  "canal",
  "water-body",
  "building",
  "tree",
  "other",
] as const satisfies readonly ObstacleType[];

/** The obstacles to list: all of them, or those that a line of the last step is about. */
type Listed = "marked" | "voltage";

/** Step 2: what stands on the land. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle, those with no type 1 after another, the marked ones, or the file's shapes to mark more. */
  show: (what: Listed | "no-type" | "all" | { id: string }) => void;
} {
  const { draft, shapes, facts } = w;
  /** The list of the marked obstacles, or the file's shapes to mark. Until the user picks one, the draft says which. */
  const [screen, setScreen] = useState<"list" | "mark">();
  /** The user went through the marked obstacles, which come before the suggested ones. */
  const [kept, setKept] = useState(false);
  const [refused, setRefused] = useState<readonly string[]>([]);
  const [only, setOnly] = useState<Listed>();
  const [editing, setEditing] = useState<string>();
  /** The last step sent the user here to give the types that are missing, and takes them back. */
  const [givingTypes, setGivingTypes] = useState(false);
  const [type, setType] = useState<ObstacleType>();
  const [selected, setSelected] = useChoice<readonly string[]>(
    draft.version,
    [],
  );
  const isFree = (id: string) => {
    const use = w.byId.get(id)?.use;
    return use !== "plot" && use !== "obstacle";
  };
  const choice = (ids: readonly string[]) => setSelected(ids.filter(isFree));
  const sweep = useSweep(w, selected, choice);
  const inFile = useMemo(
    () => shapes.filter((it) => it.use === "obstacle"),
    [shapes],
  );
  const { byHand } = w;
  const count = inFile.length + byHand.length;
  // What was cleared stays so while another obstacle is removed or corrected.
  const [cleared, setCleared] = useChoice<readonly string[]>(
    useMemo(() => inFile.map((it) => it.id).join(), [inFile]),
    [],
  );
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
    if (voltageToCheck === undefined) return undefined;
    return voltageToCheck === "not-known"
      ? say.missing["not-known"]
      : say.missing.voltage;
  };
  const isListed = (shape: SiteShape) => {
    if (shape.use !== "obstacle") return false;
    return only !== "voltage" || facts[shape.id]?.voltageToCheck !== undefined;
  };
  // Once nothing is missing, the list is of all the obstacles again.
  const listed = only !== undefined && [...inFile, ...byHand].some(isListed);
  const untyped = inFile
    .filter((it) => facts[it.id]?.blockers.includes("no-type"))
    .map((it) => it.id);
  const show = (what: Listed | "no-type" | "all" | { id: string }) => {
    setGivingTypes(what === "no-type");
    if (what === "no-type") return setEditing(untyped[0]);
    if (typeof what !== "string") return setEditing(what.id);
    setEditing(undefined);
    setScreen(what === "marked" ? "list" : "mark");
    setOnly(what === "all" ? undefined : what);
  };
  const focus = shapes.filter((it) => it.use === "plot").map((it) => it.id);
  const toBoundary = { label: back, onClick: () => w.go("boundary") };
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
  const isByHand = shape && facts[shape.id]?.origin === "by-hand";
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
              // One that has its type now is no longer in the list.
              const next = givingTypes
                ? untyped[untyped.indexOf(shape.id) + 1]
                : undefined;
              setEditing(next);
              if (givingTypes && next === undefined) w.go("check");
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
            brief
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
    // The file has them all only when none was left out or added by hand.
    const asBefore =
      inFile.length ===
        Object.values(w.land).filter((it) => it.use === "obstacle").length &&
      inFile.every((it) => changeOf.get(it.id) === "unchanged");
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
      focus,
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
          onOpen={(id) => show({ id })}
          onMore={() => show("all")}
          onBack={toBoundary.onClick}
          onNext={() => {
            if (cleared.length === 0) return next();
            w.change(
              (version) =>
                markShapes({
                  ...w.ref,
                  version,
                  selection: { places: cleared.map(Number) },
                  mark: "left-out",
                }),
              () => {
                setCleared([]);
                if (checked) next();
              },
            );
            if (!checked) next();
          }}
          pending={w.pending}
        />
      ),
      map: {
        shapes: w.onMap.map((it) =>
          gone.has(it.id) ? { ...it, use: "unmarked" } : it,
        ),
        onSelectedIdsChange: ([id]) => {
          if (id && w.byId.get(id)?.use === "obstacle") show({ id });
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
    return {
      show,
      screen: "suggested-obstacles",
      focus,
      panel: (
        <SuggestedObstacles
          groups={groupsOf(suggested, {
            noteOf: (it) => {
              const volts = byPlace.get(it.id)?.lineVoltage;
              return volts ? formatVoltage(volts) : sizeOf(it);
            },
            missing: ({ id, obstacleType }) =>
              obstacleType === "transmission-line" &&
              byPlace.get(id)?.lineVoltage === undefined
                ? say.missing["not-known"]
                : undefined,
          })}
          leftOut={count === 0 ? leftOut : undefined}
          cleared={refused}
          onClearedChange={setRefused}
          onMore={() => show("all")}
          onBack={count > 0 ? () => setKept(false) : toBoundary.onClick}
          onNext={() =>
            w.change(
              (version) =>
                acceptObstacles({
                  ...w.ref,
                  version,
                  places: suggested
                    .filter((it) => !out.has(it.id))
                    .map((it) => Number(it.id)),
                }),
              () => w.go(),
            )
          }
          pending={w.pending}
        />
      ),
      map: {
        shapes: w.onMap.map(asSuggested),
        toggles: true,
        onSelectedIdsChange: ([id]) => {
          if (id === undefined || !byPlace.has(id)) return;
          setRefused(
            out.has(id) ? refused.filter((it) => it !== id) : [...refused, id],
          );
        },
      },
    };
  }

  // In a new file for a site, one of its obstacles may still wait for its match.
  if (!w.from && screen === undefined && count === 0 && !checked)
    return {
      show,
      screen: "no-obstacles",
      focus,
      panel: (
        <StepPanel
          title={say.none.title}
          body={say.none.body}
          link={{ label: say.none.mark, onClick: () => show("all") }}
          back={toBoundary}
          primary={{ label: say.without, onClick: next }}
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
  const primary =
    selected.length === 0 && waiting
      ? toSuggestions
      : selected.length === 0
        ? {
            label: count === 0 ? say.without : plural(count, say.keep),
            onClick: next,
          }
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
                (passed) =>
                  w.say(plural(sent - passed, say.marked[type]), "last"),
              );
            },
          };
  return {
    show,
    screen: "mark-obstacles",
    focus,
    panel: (
      <MarkObstacles
        shapes={listed ? [...shapes, ...byHand] : shapes}
        leftOut={count === 0 ? leftOut : undefined}
        selected={selected}
        onSelected={choice}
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
            it.use === "obstacle" ? () => show({ id: it.id }) : undefined,
          only: listed ? isListed : undefined,
        }}
        link={
          waiting && selected.length > 0
            ? toSuggestions
            : waiting || count === 0
              ? undefined
              : listed
                ? { label: say.seeAll, onClick: () => show("all") }
                : {
                    label: plural(count, say.see),
                    onClick: () => show("marked"),
                  }
        }
        back={toBoundary}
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
  props: Omit<ObstacleGroupsStepProps, "words" | "title" | "body" | "action">,
) {
  const phone = useWizardSize() === "phone";
  const { title, body, bodyShort, accept } = say.suggested;
  return (
    <ObstacleGroupsStep
      {...props}
      words={words}
      title={title}
      body={phone ? bodyShort : body}
      action={accept}
    />
  );
}

function MarkObstacles({
  shapes,
  leftOut,
  selected,
  onSelected,
  type,
  onType,
  choosing,
  ...panel
}: {
  shapes: readonly SiteShape[];
  leftOut: string | undefined;
  selected: readonly string[];
  onSelected: (ids: readonly string[]) => void;
  type: ObstacleType | undefined;
  onType: (type: ObstacleType) => void;
  choosing: ShapeChoosing;
} & Pick<StepPanelProps, "link" | "back" | "primary" | "pending">) {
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
          choosing={choosing}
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
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
    </StepPanel>
  );
}

/** The obstacles by type. With [changeOf], each type says what the new file does to it. */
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
      : words.wizard.boundary.match.same;
  };
  return [...GROUPS, undefined].flatMap((type) => {
    const mine = obstacles.filter((it) => it.obstacleType === type);
    if (mine.length === 0) return [];
    return [
      {
        id: type ?? "none",
        name: type ? groups.name[type] : say.missing["no-type"],
        note: changeOf && changesIn(mine, changeOf),
        obstacles: mine.map((it) => ({
          id: it.id,
          name: nameOf(it, it.id),
          note: noteOf(it),
          missing: missing(it),
        })),
      },
    ];
  });
}
