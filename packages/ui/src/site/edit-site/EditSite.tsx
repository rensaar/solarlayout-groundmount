"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ArrowLeft, LocateFixed, Move, PencilLine } from "lucide-react";
import {
  Accordion,
  AccordionItem,
  Alert,
  Badge,
  Button,
  cn,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Icon,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { fill, plural } from "../../lib/words";
import { useReviewSize } from "../review-layout/use-review-size";
import { useSidePanel } from "../review-layout/use-side-panel";
import { NameField } from "../shape-details/NameField";
import type { FactLimits, ShapeFacts } from "../shape-details/obstacle-facts";
import { ObstacleFacts } from "../shape-details/ObstacleFacts";
import { BuildableArea, type BuildableAreaProps } from "../buildable-area";
import { SetbackField } from "../shape-details/SetbackField";
import { afterTyping } from "../shape-details/use-as-typed";
import { WizardSize } from "../import-wizard/wizard-size";
import { MapFoldContext, type SiteSetback, type SiteShape } from "../site-map";
import { SolvedOverlaps, type SolvedGroup } from "../solved-overlaps";
import { RecordFacts } from "../site-summary/RecordFacts";
import { formOf } from "../site-summary/RecordHead";
import { formatArea, formatLength } from "../size";
import {
  AddButton,
  type Adding,
  ChooseType,
  DrawnType,
  PanelHead,
  type TypeToDraw,
} from "./AddObstacle";
import { EditSiteBar, type EditSiteBarProps } from "./EditSiteBar";
import { groupOf, groupsOf } from "./groups";
import { RemovedItem, rowOf, SiteItem, typeAndSize } from "./SiteItems";
import type { EditSiteWords } from "./words";

export interface EditSiteProps
  extends
    EditSiteBarProps,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof EditSiteBarProps | "children" | "onSelect" | "onChange"
    > {
  /**
   * The plots and obstacles of the draft. A removed obstacle is one that is
   * left out. Keep the same objects while they are the same.
   */
  shapes: readonly SiteShape[];
  /** The plots' total area, in square metres: the API's figure. */
  area?: number;
  /** The setback of the site for all its plots. */
  plotSetback: SiteSetback;
  /** A new one in metres, or undefined to go back to the default. */
  onPlotSetback: (distance: number | undefined) => void | Promise<boolean>;
  /** What is left to build on, as the draft would be saved now. */
  buildable?: Omit<BuildableAreaProps, "words" | "heading" | "className">;
  /** The one whose details show in the list's place. */
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
  /** Flies the map to it. */
  onShow: (id: string) => void;
  /** A change to the selected plot's name, or to the obstacle's name and facts. */
  onChange: (facts: ShapeFacts) => void | Promise<boolean>;
  onRemove: (id: string) => void;
  onBringBack: (id: string) => void;
  /** What the facts of an obstacle may be. */
  limits: FactLimits;
  /** What the person can draw, in the order to list it. Without any, nothing can be added. */
  types?: readonly TypeToDraw[];
  /**
   * An obstacle is being added. Once it has a type the map draws it, and on a
   * phone the map then has the list's height too.
   */
  adding?: Adding;
  /** The person begins to add, chooses a type, or with undefined goes back. */
  onAdding?: (adding: Adding | undefined) => void;
  /** The person wants to move the selected obstacle, or to draw it again. */
  onRedraw?: (id: string) => void;
  /** The map takes the selected obstacle's new shape. On a phone it then has the list's height too. */
  redrawing?: boolean;
  /** Plots overlap, which the person solves before the save. */
  overlap?: { text: string; onSolve: () => void };
  /** What happened to the plots that overlapped. */
  solved?: readonly SolvedGroup[];
  /** Asks about 2 of them again. */
  onSolvedChange?: (pair: string) => void;
  /** What the person has to answer, as a `StepPanel` with its own way back. It has the list's place. Its `id` names the screen: with a new one the focus goes to its title. */
  question?: { id: string; panel: ReactNode };
  /** A change is on its way. */
  pending?: boolean;
  /** A `SiteMap`. Give it the whole height: `className="h-full"`. */
  map: ReactNode;
}

/**
 * A change to the site without a file: what is on the site in groups beside
 * the map, what is removed, and 1 button that saves it all as the next revision.
 * On a phone the map stays in view above the list.
 */
export function EditSite({
  words,
  project,
  revision,
  onLeave,
  onUndo,
  onRedo,
  onDiscard,
  shapes,
  area,
  plotSetback,
  onPlotSetback,
  buildable,
  selectedId,
  onSelect,
  onShow,
  onChange,
  onRemove,
  onBringBack,
  limits,
  types = [],
  adding,
  onAdding,
  onRedraw,
  redrawing = false,
  onSave,
  changed,
  reason,
  saving,
  overlap,
  solved = [],
  onSolvedChange,
  question,
  pending = false,
  map,
  className,
  ref,
  ...props
}: EditSiteProps) {
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const size = useReviewSize(root);
  const back = useRef<HTMLButtonElement>(null);
  const { edit } = words;
  const removed = shapes.filter((shape) => shape.use === "left-out");
  const onSite = shapes.filter((shape) => shape.use !== "left-out");
  const groups = groupsOf(onSite);
  /** The groups that are open. They stay so while something else has the panel. */
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const selected = onSite.find((shape) => shape.id === selectedId);
  const drawing = adding?.type;
  const choosing = adding !== undefined && drawing === undefined;
  /** Adding has the list's place, and on a phone the map has its height while something is drawn. */
  const isOnMap = drawing !== undefined || (redrawing && !!selected);
  const isListAway =
    question !== undefined ||
    (!selected && adding !== undefined) ||
    (isOnMap && size === "phone");
  const { isClosed, fold } = useSidePanel({
    size,
    label: edit.site,
    showing: question ? `question-${question.id}` : selected?.id,
    isOnMap,
  });
  const { panel, above, onScroll } = useSteadyList(
    removed.length,
    !selected && !isListAway && !isClosed,
  );

  const add = useRef<HTMLButtonElement>(null);
  /** Where the focus goes once the button that had it is gone. */
  const next = useRef<Next>(undefined);
  useEffect(() => {
    const to = next.current;
    if (to === undefined) return;
    // The change is still on its way, so the row is where it was.
    if (
      "was" in to &&
      shapes.some(({ id, use }) => id === to.id && use === to.was)
    )
      return;
    next.current = undefined;
    // Someone may have gone on already, such as to the map.
    if (document.activeElement !== document.body) return;
    const partOf = (id: string) =>
      panel.current?.querySelector<HTMLElement>(
        `${rowOf(id)} [data-part=${to.part}]`,
      );
    if (to.part === "open") partOf(to.id)?.focus();
    else if (to.part !== "act" || selected) back.current?.focus();
    else {
      const there = new Set(
        shapes.filter(({ use }) => use === to.was).map(({ id }) => id),
      );
      const near = to.near.find((id) => there.has(id));
      ((near !== undefined && partOf(near)) || add.current)?.focus();
    }
  });

  // The button that was pressed goes with the step that it ends.
  const firstType = useRef<HTMLButtonElement>(null);
  const solve = useRef<HTMLButtonElement>(null);
  const step = question
    ? `question-${question.id}`
    : choosing
      ? "choose"
      : drawing
        ? "draw"
        : "list";
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    const wasAsked = lastStep.current.startsWith("question-");
    lastStep.current = step;
    if (step.startsWith("question-")) {
      root.current
        ?.querySelector<HTMLElement>("[data-part=step-title]")
        ?.focus();
      return;
    }
    if (document.activeElement !== document.body) return;
    // What was added is open: its details have the way back to the list.
    if (step === "list")
      (
        back.current ??
        (wasAsked ? solve.current : undefined) ??
        add.current
      )?.focus();
    else if (step === "choose") firstType.current?.focus();
  }, [step]);

  const redraw = useRef<HTMLButtonElement>(null);
  const wasRedrawing = useRef(redrawing);
  useEffect(() => {
    if (wasRedrawing.current && !redrawing)
      if (document.activeElement === document.body) redraw.current?.focus();
    wasRedrawing.current = redrawing;
  }, [redrawing]);

  const open = (id: string) => {
    next.current = { id, part: "back" };
    onSelect(id);
  };
  const close = (shape: SiteShape) => {
    next.current = { id: shape.id, part: "open" };
    // Its row is there to go on from.
    const group = groupOf(shape);
    if (!openGroups.includes(group)) setOpenGroups([...openGroups, group]);
    onSelect(undefined);
  };
  /**
   * The obstacle leaves its group, or comes back to it. The focus stays where
   * it was: on the obstacle after it, or on the one before it when it was the
   * last.
   */
  const act = (id: string, change: (id: string) => void) => {
    const its = shapes.find((shape) => shape.id === id);
    if (its) {
      const was = its.use;
      const ids = shapes
        .filter(
          (shape) =>
            shape.use === was &&
            (was === "left-out" || groupOf(shape) === groupOf(its)),
        )
        .map((shape) => shape.id);
      const at = ids.indexOf(id);
      const near = [...ids.slice(at + 1), ...ids.slice(0, at).reverse()];
      next.current = { id, part: "act", was, near };
    }
    change(id);
  };
  const handlers = useStable({
    onSelect: open,
    onRemove: (id: string) => {
      act(id, onRemove);
    },
    onBringBack: (id: string) => {
      act(id, onBringBack);
    },
  });

  const addButton =
    types.length > 0 && !redrawing ? (
      <AddButton
        ref={add}
        onClick={() => {
          onAdding?.({});
        }}
        words={edit}
      />
    ) : null;
  const { separator } = words.details.head;
  const plots = onSite.filter(({ use }) => use === "plot").length;

  return (
    <div
      ref={merged}
      aria-busy={pending}
      className={cn(
        "@container/review h-full min-h-0 bg-default font-sans",
        className,
      )}
      {...props}
    >
      <div className="flex h-full min-h-0 flex-col">
        <EditSiteBar
          words={words}
          project={project}
          revision={revision}
          onLeave={onLeave}
          onUndo={onUndo}
          onRedo={onRedo}
          onDiscard={onDiscard}
          onSave={onSave}
          changed={changed}
          reason={reason}
          saving={saving}
          phone={size === "phone" || size === "side"}
        />
        <p role="status" className="sr-only">
          {pending ? words.wizard.working : ""}
        </p>
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col",
            isClosed ||
              "@tablet/review:grid @tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1",
          )}
        >
          <div
            className={cn(
              "order-last flex min-h-0 min-w-0 flex-col border-t border-default bg-surface @tablet/review:order-none @tablet/review:border-t-0 @tablet/review:border-r",
              // On a phone only what a type can be drawn as stays under a drawing.
              isOnMap ? "flex-none" : "flex-3",
              isClosed && "hidden",
            )}
          >
            {question ? (
              <WizardSize value={size}>
                <div className="min-h-0 flex-1">{question.panel}</div>
              </WizardSize>
            ) : selected ? (
              isOnMap && size === "phone" ? null : (
                <PanelHead
                  title={selected.name}
                  before={
                    <Button
                      ref={back}
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={edit.all}
                      className="-ml-2 shrink-0"
                      onClick={() => {
                        close(selected);
                      }}
                    >
                      <Icon icon={ArrowLeft} />
                    </Button>
                  }
                >
                  {addButton}
                </PanelHead>
              )
            ) : choosing ? (
              <ChooseType
                ref={firstType}
                types={types}
                onChoose={(type) => {
                  onAdding?.({ type });
                }}
                onCancel={() => {
                  onAdding?.(undefined);
                }}
                words={words}
              />
            ) : drawing ? (
              <DrawnType
                type={drawing}
                form={adding?.form}
                types={types}
                onChange={(next) => {
                  onAdding?.(next);
                }}
                phone={size === "phone"}
                words={words}
              />
            ) : (
              <PanelHead title={edit.site}>{addButton}</PanelHead>
            )}
            <div
              ref={panel}
              key={selected ? "one" : "all"}
              onScroll={onScroll}
              className={cn(
                "min-h-0 text-md text-default",
                isListAway
                  ? "h-0 flex-none overflow-hidden"
                  : "flex-1 overflow-y-auto",
              )}
              style={{
                // `useSteadyList` does this, also where the browser does not.
                overflowAnchor: "none",
                // The browser keeps the layout of the rows, which takes it
                // over half a second to make for the largest site.
                contentVisibility: isListAway ? "hidden" : undefined,
              }}
            >
              {selected ? (
                <Selected
                  key={selected.id}
                  shape={selected}
                  limits={limits}
                  redraw={redraw}
                  onRedraw={onRedraw}
                  redrawing={redrawing}
                  onShow={onShow}
                  onChange={onChange}
                  onRemove={(id) => {
                    afterTyping(() => {
                      act(id, onRemove);
                    })();
                  }}
                  words={words}
                />
              ) : (
                <>
                  {overlap ? (
                    <div className="border-b border-default p-4">
                      <Alert
                        tone="warning"
                        actions={
                          <Button
                            ref={solve}
                            variant="link"
                            onClick={overlap.onSolve}
                          >
                            {words.wizard.overlap.solve}
                          </Button>
                        }
                      >
                        {overlap.text}
                      </Alert>
                    </div>
                  ) : null}
                  {solved.length > 0 ? (
                    <ul className="border-b border-default px-4 py-1">
                      <SolvedOverlaps
                        groups={solved}
                        onChange={onSolvedChange}
                        words={words}
                      />
                    </ul>
                  ) : null}
                  <div ref={above} className="border-b border-default px-4">
                    {removed.length > 0 ? (
                      <Accordion flush>
                        <AccordionItem
                          value="removed"
                          title={edit.removed}
                          summary={
                            <Badge tone="warning">
                              {formatCount(removed.length)}
                            </Badge>
                          }
                        >
                          <ul className="*:pl-3 *:pr-1">
                            {removed.map((shape) => (
                              <RemovedItem
                                key={shape.id}
                                shape={shape}
                                size={typeAndSize(shape, words, separator)}
                                onBringBack={handlers.onBringBack}
                                words={words}
                              />
                            ))}
                          </ul>
                        </AccordionItem>
                      </Accordion>
                    ) : (
                      // As high as the line of the removed, which takes its place.
                      <p className="flex min-h-control-xl items-center text-sm text-muted tabular-nums">
                        {[
                          ...(area === undefined ? [] : [formatArea(area)]),
                          plural(plots, words.summary.count.plot),
                          plural(
                            onSite.length - plots,
                            words.summary.count.obstacle,
                          ),
                        ].join(separator)}
                      </p>
                    )}
                  </div>
                  <div className="border-b border-default px-4 py-3">
                    <SetbackField
                      words={words}
                      of="site"
                      setback={plotSetback}
                      limit={limits.setback}
                      onChange={onPlotSetback}
                    />
                  </div>
                  {buildable ? (
                    <BuildableArea
                      {...buildable}
                      words={words}
                      className="border-b border-default px-4 py-3"
                    />
                  ) : null}
                  <div className="px-4 py-2">
                    <Accordion
                      flush
                      value={openGroups}
                      onValueChange={setOpenGroups}
                    >
                      {groups.map(({ group, shapes: its }) => (
                        <AccordionItem
                          key={group}
                          value={group}
                          title={edit.groups[group]}
                          summary={formatCount(its.length)}
                        >
                          <ul className="*:pl-3 *:pr-1">
                            {its.map((shape) => (
                              <SiteItem
                                key={shape.id}
                                shape={shape}
                                missing={toDoOn(shape, words)}
                                size={
                                  // The other groups are of 1 type.
                                  group === "water"
                                    ? typeAndSize(shape, words, separator)
                                    : undefined
                                }
                                words={words}
                                onSelect={handlers.onSelect}
                                onRemove={handlers.onRemove}
                              />
                            ))}
                          </ul>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </div>
                </>
              )}
            </div>
          </div>
          <div
            className={cn(
              "relative min-h-0 min-w-0 *:min-h-0",
              isOnMap ? "flex-1" : "flex-2",
            )}
          >
            <MapFoldContext value={fold}>{map}</MapFoldContext>
          </div>
        </div>
      </div>
    </div>
  );
}

/** For a plot that overlaps others: "Overlaps Plot B". */
const overlapping = (
  { overlaps: [only, ...others] = [] }: SiteShape,
  { wizard: { overlap } }: EditSiteWords,
) =>
  only === undefined
    ? undefined
    : others.length === 0
      ? fill(overlap.with, { name: only.name })
      : plural(others.length + 1, overlap.withMany);

/** What the list says of a plot or an obstacle to look at. An overlap comes first, as it stops the save. */
const toDoOn = (shape: SiteShape, words: EditSiteWords) =>
  overlapping(shape, words) ??
  (shape.setback?.toCheck ? words.wizard.obstacles.missing.setback : undefined);

type Next =
  | { id: string; part: "back" }
  | { id: string; part: "open" }
  | {
      id: string;
      part: "act";
      was: SiteShape["use"];
      /** The others of its list, the nearest after it first. */
      near: readonly string[];
    }
  | undefined;

/**
 * For a panel that scrolls: keeps the list where it is on the screen when a
 * row comes or goes in the part above it, as `count` tells. When the person
 * opens or closes that part, the list moves as they expect. While something
 * else has the panel, the list's place is kept.
 */
function useSteadyList(count: number, isShown: boolean) {
  const panel = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const last = useRef({ count, height: 0 });
  const place = useRef(0);

  // The part above opens and closes over time, without a render.
  useEffect(() => {
    if (!isShown || !above.current) return;
    const part = above.current;
    const observer = new ResizeObserver(() => {
      last.current.height = part.offsetHeight;
    });
    observer.observe(part);
    return () => {
      observer.disconnect();
    };
  }, [isShown]);

  // Not every browser keeps the place of what was hidden.
  useLayoutEffect(() => {
    if (isShown && panel.current) panel.current.scrollTop = place.current;
  }, [isShown]);

  useLayoutEffect(() => {
    const was = last.current;
    if (!isShown || !panel.current || !above.current) return;
    const height = above.current.offsetHeight;
    last.current = { count, height };
    if (count === was.count) return;
    // Where the person sees the removed, the list below closes the gap.
    if (height > was.height || was.height < panel.current.scrollTop)
      panel.current.scrollBy({
        top: height - was.height,
        behavior: "instant",
      });
  }, [count, isShown]);

  const onScroll = () => {
    if (isShown && panel.current) place.current = panel.current.scrollTop;
  };
  return { panel, above, onScroll };
}

interface RowHandlers {
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onBringBack: (id: string) => void;
}

/** The same functions at each draw, which call the latest ones: a row then draws again only when its shape changes. */
function useStable(handlers: RowHandlers): RowHandlers {
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  const [stable] = useState<RowHandlers>(() => ({
    onSelect: (id) => {
      latest.current.onSelect(id);
    },
    onRemove: (id) => {
      latest.current.onRemove(id);
    },
    onBringBack: (id) => {
      latest.current.onBringBack(id);
    },
  }));
  return stable;
}

/** What an obstacle is, how long a line is, and where it came from: "Building · area · added by hand". */
const aboutOf = (
  shape: SiteShape,
  { shape: { type }, details }: EditSiteWords,
) =>
  [
    shape.obstacleType && type[shape.obstacleType],
    details.kind[formOf(shape)],
    shape.length === undefined ? undefined : formatLength(shape.length),
    shape.redrawable ? details.byHand : details.fromFile,
  ]
    .filter(Boolean)
    .join(details.head.separator);

/**
 * The selected plot or obstacle: its name, its facts, and what can be done
 * with an obstacle.
 */
function Selected({
  shape,
  limits,
  redraw,
  onRedraw,
  redrawing,
  onShow,
  onChange,
  onRemove,
  words,
}: Pick<
  EditSiteProps,
  | "limits"
  | "onShow"
  | "onChange"
  | "onRemove"
  | "onRedraw"
  | "redrawing"
  | "words"
> & {
  shape: SiteShape;
  redraw: Ref<HTMLButtonElement>;
}) {
  const { edit, details } = words;
  const isPoint = shape.geometry.type === "Point";
  return (
    <div className="grid gap-4 p-4">
      <div className="flex min-h-control-sm items-center gap-2">
        <p className="flex-1 text-sm text-muted">
          {shape.use === "plot" ? details.plot : aboutOf(shape, words)}
        </p>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={fill(words.site.show.label, { name: shape.name })}
          onClick={() => {
            onShow(shape.id);
          }}
        >
          <Icon icon={LocateFixed} />
        </Button>
      </div>
      <NameField shape={shape} onChange={onChange} words={words} />
      {shape.use === "obstacle" ? (
        <ObstacleFacts
          shapes={[shape]}
          limits={limits}
          onChange={onChange}
          words={words}
        >
          {shape.area === undefined ? null : (
            <DescriptionList size="sm">
              <DescriptionItem>
                <DescriptionTerm>{words.site.record.area}</DescriptionTerm>
                <DescriptionDetails numeric>
                  {formatArea(shape.area)}
                </DescriptionDetails>
              </DescriptionItem>
            </DescriptionList>
          )}
        </ObstacleFacts>
      ) : (
        <>
          <RecordFacts shape={{ ...shape, setback: undefined }} words={words} />
          {shape.setback ? (
            <SetbackField
              words={words}
              of="plot"
              setback={shape.setback}
              limit={limits.setback}
              onChange={(next) => onChange({ setback: next })}
            />
          ) : null}
        </>
      )}
      {onRedraw && shape.redrawable && !redrawing ? (
        <div>
          <Button
            ref={redraw}
            size="sm"
            onClick={() => {
              onRedraw(shape.id);
            }}
          >
            <Icon icon={isPoint ? Move : PencilLine} />
            {isPoint ? edit.redraw.move : edit.redraw.again}
          </Button>
        </div>
      ) : null}
      {shape.use === "obstacle" && !redrawing ? (
        <div className="border-t border-default pt-4">
          <Button
            variant="danger-secondary"
            size="sm"
            onClick={() => {
              onRemove(shape.id);
            }}
          >
            {fill(edit.removeOne, {
              name: edit.draw.noun[shape.obstacleType ?? "other"],
            })}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
