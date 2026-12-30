import { type ReactNode, useMemo, useState } from "react";
import { Field, Select } from "@rensaar/ui";
import {
  LeftOutNote,
  type StepAction,
  StepPanel,
  type StepPanelProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import { typesOfAny } from "@solarlayout/ui/site/shape-details";
import { type ShapeChoosing, ShapeList } from "@solarlayout/ui/site/shape-list";
import type { ObstacleType, SiteShape } from "@solarlayout/ui/site/site-map";
import { plural } from "@/application/projects/view";
import { selectionOf } from "@/application/site/selection";
import { markShapes } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import {
  goOn,
  type ObstaclesStep,
  obstacleState,
  usedAs,
} from "./obstacle-parts";
import { sizeOf, type Stage, type Wizard } from "./stage";
import { useMapChoosing } from "./use-map-choosing";
import { useTicks } from "./use-ticks";

const NONE: readonly string[] = [];
const words = messages.site;
const { card } = words;
const { obstacles: say, choose } = words.wizard;
const TYPES = Object.entries(words.shape.type) as [ObstacleType, string][];

/** What a shape is already, so that it cannot be marked. */
const settledAs = ({ use, obstacleType }: SiteShape) => {
  if (use === "obstacle" && obstacleType) return words.shape.type[obstacleType];
  return use === "plot" || use === "obstacle"
    ? words.shape.use[use]
    : undefined;
};

/** All the file's shapes, to mark as obstacles of 1 type at a time. */
export function useMarkObstacles(
  w: Wizard,
  { count, leftOut, missing, toDetails, next }: ObstaclesStep,
  {
    back,
    toList,
  }: {
    /** The way back to the screen that sent the user here. Without one, the bar goes on. */
    back: StepAction | undefined;
    /** Opens the list of the marked obstacles. */
    toList: () => void;
  },
): () => Stage {
  const { draft, shapes, facts } = w;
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

  const mark = (type: ObstacleType) => {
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
  };
  /** The way on is in the bar. Here is what is done with what is selected, and the way back to a list. */
  const primary =
    selected.length === 0
      ? back
      : {
          label: type ? plural(selected.length, say.mark[type]) : say.needsType,
          disabled: type === undefined,
          onClick: () => {
            if (type) mark(type);
          },
        };
  const seeList =
    count === 0
      ? undefined
      : { label: plural(count, say.see), onClick: toList };
  const link = back ? (selected.length > 0 ? back : undefined) : seeList;

  return () => {
    const looking = w.look.on("mark-obstacles");
    return {
      screen: "mark-obstacles",
      ticks: marking.steps,
      onEscape: looking.id === undefined ? undefined : looking.close,
      closeUp: looking.isChoosing,
      primary: selected.length > 0 || back ? undefined : goOn(next),
      panel: (
        <MarkObstacles
          shapes={shapes}
          leftOut={count === 0 ? leftOut : undefined}
          selected={selected}
          onSelected={choice}
          types={types}
          type={type}
          onType={setType}
          choosing={{ noteOf: sizeOf, settledAs, missing }}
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
          link={link}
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
  };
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
