import { useMemo, useRef, useState } from "react";
import { Field, Select } from "@rensaar/ui";
import {
  type ObstacleGroup,
  ObstacleGroupsStep,
  StepPanel,
  type StepPanelProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import {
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
} from "@/application/site/view";
import {
  checkObstacles,
  describeShape,
  markShapes,
} from "@/app/(app)/projects/site-actions";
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
type Listed = "marked" | "missing" | "voltage";

/** Step 2: what stands on the land. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle, the marked ones, or the file's shapes to mark more. */
  show: (what: Listed | "all" | { id: string }) => void;
} {
  const { draft, shapes, facts } = w;
  // A new file for a site starts with the obstacles that the site has.
  const [marking, setMarking] = useState(w.from === undefined);
  const [only, setOnly] = useState<Listed>();
  const [editing, setEditing] = useState<string>();
  const [type, setType] = useState<ObstacleType>();
  const [selected, setSelected] = useChoice<readonly string[]>(
    draft.version,
    [],
  );
  const [cleared, setCleared] = useChoice<readonly string[]>(draft.version, []);
  /** What was typed and is on its way: a change sends every fact of the obstacle. */
  const unsaved = useRef<{ id?: string; facts: ShapeFacts; waiting: number }>({
    facts: {},
    waiting: 0,
  });
  const isFree = (id: string) => {
    const use = w.byId.get(id)?.use;
    return use !== "plot" && use !== "obstacle";
  };
  const choice = (ids: readonly string[]) => setSelected(ids.filter(isFree));
  const sweep = useSweep(w, selected, choice);
  const obstacles = useMemo(
    () => shapes.filter((it) => it.use === "obstacle"),
    [shapes],
  );
  const missing = (shape: SiteShape) => {
    const { blockers = [], voltageToCheck } = facts[shape.id] ?? {};
    const fact = blockers.find((it) => it === "no-type" || it === "no-height");
    if (fact === "no-type" || fact === "no-height") return say.missing[fact];
    if (voltageToCheck === undefined) return undefined;
    return voltageToCheck === "not-known"
      ? words.details.voltageNotKnown
      : say.missing.voltage;
  };
  const isListed = (shape: SiteShape) => {
    if (shape.use !== "obstacle") return false;
    if (only === "missing")
      return (facts[shape.id]?.blockers ?? []).some(
        (it) => it === "no-type" || it === "no-height",
      );
    return only !== "voltage" || facts[shape.id]?.voltageToCheck !== undefined;
  };
  // Once nothing is missing, the list is of all the obstacles again.
  const listed = only !== undefined && obstacles.some(isListed);
  const show = (what: Listed | "all" | { id: string }) => {
    if (typeof what !== "string") return setEditing(what.id);
    setEditing(undefined);
    setMarking(true);
    setOnly(what === "all" ? undefined : what);
  };
  const focus = shapes.filter((it) => it.use === "plot").map((it) => it.id);
  const toBoundary = { label: back, onClick: () => w.go("boundary") };
  const next = () => {
    if (draft.progress?.obstaclesChecked) return w.go();
    w.change(
      (version) => checkObstacles({ ...w.ref, version }),
      () => w.go(),
    );
  };

  const shape = editing === undefined ? undefined : w.byId.get(editing);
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
    return {
      show,
      screen: `obstacle-${shape.id}`,
      focus: [shape.id],
      panel: (
        <StepPanel
          title={name}
          body={body}
          link={{
            label: fill(say.editor.leaveOut, { name }),
            onClick: () => {
              setEditing(undefined);
              w.change((version) =>
                markShapes({
                  ...w.ref,
                  version,
                  selection: { places: [Number(shape.id)] },
                  mark: "left-out",
                }),
              );
            },
          }}
          primary={{
            label: say.editor.done,
            onClick: () => setEditing(undefined),
          }}
        >
          <ObstacleFacts
            brief
            key={shape.id}
            words={words}
            shapes={[shape]}
            onChange={(changed) => {
              const now = unsaved.current;
              const before =
                now.id === shape.id && now.waiting > 0 ? now.facts : {};
              const sent = { ...before, ...changed };
              unsaved.current = {
                id: shape.id,
                facts: sent,
                waiting: now.waiting + 1,
              };
              w.change(async (version) => {
                const step = await describeShape({
                  ...w.ref,
                  version,
                  place: Number(shape.id),
                  ...descriptionOf(shape, sent),
                });
                unsaved.current.waiting -= 1;
                return step;
              });
            }}
          />
        </StepPanel>
      ),
      map: { selectedIds: [shape.id] },
    };
  }

  if (w.from && !marking && obstacles.length > 0) {
    const gone = new Set(cleared);
    const changeOf = new Map(
      w.changes.map((it) => [String(it.place), it.kind]),
    );
    const asBefore = obstacles.every(
      (it) => changeOf.get(it.id) === "unchanged",
    );
    const revision = w.from.number;
    return {
      show,
      screen: "obstacle-groups",
      focus,
      panel: (
        <ObstacleGroupsStep
          words={words}
          title={say.again.title}
          body={fill(
            asBefore
              ? plural(obstacles.length, say.again.same)
              : say.again.changed,
            { revision },
          )}
          groups={groupsOf(obstacles, (id) => changeOf.get(id), missing)}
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
              draft.progress?.obstaclesChecked ? () => w.go() : undefined,
            );
            if (!draft.progress?.obstaclesChecked) next();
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

  const primary =
    selected.length === 0
      ? {
          label:
            obstacles.length === 0
              ? say.without
              : plural(obstacles.length, say.keep),
          onClick: next,
        }
      : {
          label: type ? plural(selected.length, say.mark[type]) : say.needsType,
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
        shapes={shapes}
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
          obstacles.length === 0
            ? undefined
            : listed
              ? { label: say.seeAll, onClick: () => show("all") }
              : {
                  label: plural(obstacles.length, say.see),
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

function MarkObstacles({
  shapes,
  selected,
  onSelected,
  type,
  onType,
  choosing,
  ...panel
}: {
  shapes: readonly SiteShape[];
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

/** The obstacles by type, each with what the new file does to it. */
function groupsOf(
  obstacles: readonly SiteShape[],
  changeOf: (id: string) => SiteChange["kind"] | undefined,
  missing: (shape: SiteShape) => string | undefined,
): ObstacleGroup[] {
  const { groups } = say;
  return [...GROUPS, undefined].flatMap((type) => {
    const mine = obstacles.filter((it) => it.obstacleType === type);
    if (mine.length === 0) return [];
    const count = (kind: SiteChange["kind"]) =>
      mine.filter((it) => changeOf(it.id) === kind).length;
    const [added, corrected] = [count("added"), count("corrected")];
    const notes = [
      corrected > 0 ? plural(corrected, groups.changed) : undefined,
      added > 0 ? plural(added, groups.added) : undefined,
    ].filter(Boolean);
    return [
      {
        id: type ?? "none",
        name: type ? groups.name[type] : say.missing["no-type"],
        note:
          notes.length > 0
            ? notes.join(words.details.head.separator)
            : words.wizard.boundary.match.same,
        obstacles: mine.map((it) => ({
          id: it.id,
          name: nameOf(it, it.id),
          note: sizeOf(it),
          missing: missing(it),
        })),
      },
    ];
  });
}
