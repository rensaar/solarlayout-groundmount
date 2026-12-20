import { useMemo, useRef, useState } from "react";
import { Field, Select } from "@rensaar/ui";
import {
  type ListedObstacle,
  ObstacleListStep,
  StepPanel,
  type StepPanelProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import {
  ObstacleFacts,
  type ShapeFacts,
} from "@solarlayout/ui/site/shape-details";
import { ShapeList } from "@solarlayout/ui/site/shape-list";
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
import { messages } from "@/lib/messages";
import { nameOf, type Stage, useChoice, type Wizard } from "./stage";
import { useSweep } from "./use-boundary";

const words = messages.site;
const { obstacles: say, choose, back } = words.wizard;
const TYPES = Object.entries(words.shape.type) as [ObstacleType, string][];

/** Step 2: what stands on the land. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle, or the list of them, or the file's shapes to mark more. */
  show: (what: "list" | "mark" | { id: string }) => void;
} {
  const { draft, shapes, facts } = w;
  const [shown, setShown] = useState<"list" | "mark">();
  const [editing, setEditing] = useState<string>();
  const [type, setType] = useState<ObstacleType>();
  const [selected, setSelected] = useChoice<readonly string[]>(
    draft.version,
    [],
  );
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
    () =>
      shapes
        .filter((it) => it.use === "obstacle")
        .map((shape): ListedObstacle => ({
          shape: { ...shape, name: nameOf(shape, shape.id) },
          missing: (facts[shape.id]?.blockers ?? []).filter(
            (it) => it === "no-type" || it === "no-height",
          ),
        }))
        // What still needs a fact comes first.
        .sort(
          (a, b) => Number(b.missing.length > 0) - Number(a.missing.length > 0),
        ),
    [shapes, facts],
  );
  const show = (what: "list" | "mark" | { id: string }) => {
    setEditing(typeof what === "string" ? undefined : what.id);
    if (typeof what === "string") setShown(what);
  };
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
    const size =
      shape.length !== undefined
        ? formatLength({ value: shape.length, unit: "m" })
        : shape.area !== undefined
          ? formatArea({ value: shape.area, unit: "m2" })
          : undefined;
    return {
      show,
      screen: `obstacle-${shape.id}`,
      focus: [shape.id],
      panel: (
        <StepPanel
          title={name}
          body={size ? fill(say.editor.size, { size }) : say.editor.saved}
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
            onClick: () => show("list"),
          }}
        >
          <ObstacleFacts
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

  if (obstacles.length > 0 && shown !== "mark") {
    const again = w.from && !draft.progress?.obstaclesChecked;
    return {
      show,
      screen: "obstacle-list",
      panel: (
        <ObstacleListStep
          words={words}
          title={again ? say.list.again.title : say.list.title}
          body={
            again && w.from
              ? fill(say.list.again.body, { revision: w.from.number })
              : say.list.body
          }
          obstacles={obstacles}
          onOpen={(id) => show({ id })}
          onMore={() => show("mark")}
          onBack={toBoundary.onClick}
          onNext={next}
          pending={w.pending}
        />
      ),
      map: {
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
              (passed) => {
                setShown("mark");
                w.say(plural(sent - passed, say.marked[type]), "last");
              },
            );
          },
        };
  return {
    show,
    screen: "mark-obstacles",
    list: true,
    panel: (
      <MarkObstacles
        shapes={shapes}
        selected={selected}
        onSelected={choice}
        type={type}
        onType={setType}
        link={
          obstacles.length > 0
            ? {
                label: plural(obstacles.length, say.see),
                onClick: () => show("list"),
              }
            : undefined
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
  ...panel
}: {
  shapes: readonly SiteShape[];
  selected: readonly string[];
  onSelected: (ids: readonly string[]) => void;
  type: ObstacleType | undefined;
  onType: (type: ObstacleType) => void;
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
          choosing={NOT_USED_YET}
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

/** A shape's size, and what the ones in use are already. */
const NOT_USED_YET = {
  noteOf: ({ area, length }: SiteShape) =>
    area !== undefined
      ? formatArea({ value: area, unit: "m2" })
      : length !== undefined
        ? formatLength({ value: length, unit: "m" })
        : undefined,
  settledAs: ({ use, obstacleType }: SiteShape) =>
    use === "obstacle" && obstacleType
      ? words.shape.type[obstacleType]
      : use === "plot" || use === "obstacle"
        ? words.shape.use[use]
        : undefined,
};
