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
import { ArrowLeft, Move, PencilLine, Trash2 } from "lucide-react";
import { Button, cn, Icon } from "@rensaar/ui";
import { useMergedRefs } from "../../lib/refs";
import { fill, plural } from "../../lib/words";
import { useReviewSize } from "../review-layout/use-review-size";
import { NameField } from "../shape-details/NameField";
import type { ShapeFacts } from "../shape-details/obstacle-facts";
import { ObstacleFacts } from "../shape-details/ObstacleFacts";
import type { SiteShape } from "../site-map";
import { RecordFacts } from "../site-summary/RecordFacts";
import { RecordHead } from "../site-summary/RecordHead";
import {
  AddButton,
  type Adding,
  ChooseType,
  DrawnType,
  formsOf,
  type TypeToDraw,
} from "./AddObstacle";
import { EditSiteBar, type EditSiteBarProps } from "./EditSiteBar";
import { Items, rowOf, SiteItem } from "./SiteItems";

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
  /** The one whose details show in the list's place. */
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
  /** Flies the map to it. */
  onShow: (id: string) => void;
  /** A change to the selected plot's name, or to the obstacle's name and facts. */
  onChange: (facts: ShapeFacts) => void;
  onRemove: (id: string) => void;
  onBringBack: (id: string) => void;
  /** What the person can draw, in the order to list it. Without any, nothing can be added. */
  types?: readonly TypeToDraw[];
  /**
   * An obstacle is being added. Once it has a type the map draws it, and on a
   * phone the map then has the list's height too.
   */
  adding?: Adding;
  /** The person begins to add, chooses a type, or with undefined goes back. */
  onAdding?: (adding: Adding | undefined) => void;
  /**
   * The selected obstacle was just drawn and there is something to ask about
   * it: its details then hold only the questions, and the way to the next one.
   */
  asks?: boolean;
  /** The person wants to move the selected obstacle, or to draw it again. */
  onRedraw?: (id: string) => void;
  /** The map takes the selected obstacle's new shape. On a phone it then has the list's height too. */
  redrawing?: boolean;
  /** How many plots and obstacles the change adds, removes or corrects: the API's count. */
  changes: number;
  /** The number of the revision that saving makes. */
  nextRevision: number;
  onSave: () => void;
  /** The save is on its way. */
  saving?: boolean;
  /** A change is on its way. */
  pending?: boolean;
  /** A `SiteMap`. Give it the whole height: `className="h-full"`. */
  map: ReactNode;
}

/**
 * A change to the site without a file: what is removed and what is on the
 * site beside the map, and 1 button that saves it all as the next revision.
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
  selectedId,
  onSelect,
  onShow,
  onChange,
  onRemove,
  onBringBack,
  types = [],
  adding,
  onAdding,
  asks = false,
  onRedraw,
  redrawing = false,
  changes,
  nextRevision,
  onSave,
  saving = false,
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
  const obstacles = shapes.filter((shape) => shape.use === "obstacle");
  const isAdded = (shape: SiteShape) => shape.change === "added";
  const added = obstacles.filter(isAdded);
  const onSite = [
    ...obstacles.filter((shape) => !isAdded(shape)),
    ...shapes.filter((shape) => shape.use === "plot"),
  ];
  const { panel, list: onSiteList, onScroll } = useSteadyList(added.length);
  const selected = shapes.find((shape) => shape.id === selectedId);
  const drawing = adding?.type;
  const choosing = adding !== undefined && drawing === undefined;
  /** A choice has the list's place, and on a phone a drawing has its height. */
  const isOnMap = drawing !== undefined || (redrawing && !!selected);
  const isListAway = (!selected && choosing) || (isOnMap && size === "phone");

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
      const target =
        near === undefined
          ? onSiteList.current?.querySelector<HTMLElement>("h2")
          : partOf(near);
      target?.focus();
    }
  });

  // The button that was pressed goes with the step that it ends.
  const add = useRef<HTMLButtonElement>(null);
  const firstType = useRef<HTMLButtonElement>(null);
  const step = choosing ? "choose" : drawing ? "draw" : "list";
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    if (document.activeElement !== document.body) return;
    if (step === "list") add.current?.focus();
    else if (step === "choose") firstType.current?.focus();
  }, [step]);

  const redraw = useRef<HTMLButtonElement>(null);
  const wasRedrawing = useRef(redrawing);
  useEffect(() => {
    if (wasRedrawing.current && !redrawing)
      if (document.activeElement === document.body) redraw.current?.focus();
    wasRedrawing.current = redrawing;
  }, [redrawing]);

  // The button that finished the drawing went with it. What is asked is in
  // sight, also where the panel is short.
  useEffect(() => {
    if (!asks) return;
    if (document.activeElement === document.body) back.current?.focus();
    panel.current
      ?.querySelector("[data-part=voltage]")
      ?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [asks, panel]);

  const open = (id: string) => {
    next.current = { id, part: "back" };
    onSelect(id);
  };
  const close = (id: string) => {
    next.current = { id, part: "open" };
    onSelect(undefined);
  };
  /**
   * The obstacle goes to the other list. The focus stays in this one: on the
   * obstacle after it, or on the one before it when it was the last.
   */
  const act = (id: string, change: (id: string) => void) => {
    const was = shapes.find((shape) => shape.id === id)?.use;
    if (was) {
      const ids = shapes
        .filter(({ use }) => use === was)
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
          phone={size === "phone"}
        />
        <p role="status" className="sr-only">
          {pending ? words.wizard.working : ""}
        </p>
        <div className="flex min-h-0 flex-1 flex-col @tablet/review:grid @tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1">
          <div
            className={cn(
              "order-last flex min-h-0 min-w-0 flex-col border-t border-default bg-surface @tablet/review:order-none @tablet/review:border-t-0 @tablet/review:border-r",
              // On a phone only the foot of the panel stays under a drawing.
              isOnMap ? "flex-none" : "flex-3",
            )}
          >
            {selected ? null : choosing ? (
              <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2 justify-self-start"
                  onClick={() => {
                    onAdding?.(undefined);
                  }}
                >
                  <Icon icon={ArrowLeft} />
                  {edit.all}
                </Button>
                <ChooseType
                  ref={firstType}
                  types={types}
                  onChoose={(type) => {
                    onAdding?.({ type });
                  }}
                  words={words}
                />
              </div>
            ) : drawing || types.length > 0 ? (
              <div
                className={cn(
                  "grid shrink-0 gap-4 border-b border-default p-4",
                  drawing &&
                    formsOf(types, drawing).length < 2 &&
                    "@max-tablet/review:hidden",
                )}
              >
                {drawing && added.length === 0 ? null : (
                  <AddButton
                    ref={add}
                    className={
                      drawing ? "@max-tablet/review:hidden" : undefined
                    }
                    another={added.length > 0}
                    onClick={() => {
                      onAdding?.({});
                    }}
                    words={edit}
                  />
                )}
                {drawing ? (
                  <DrawnType
                    type={drawing}
                    form={adding?.form}
                    types={types}
                    another={added.length > 0}
                    onChange={(next) => {
                      onAdding?.(next);
                    }}
                    words={words}
                  />
                ) : null}
              </div>
            ) : null}
            <div
              ref={panel}
              key={selected ? "one" : "all"}
              onScroll={onScroll}
              className={cn(
                "min-h-0 overflow-y-auto text-md text-default",
                isListAway ? "h-0 flex-none" : "flex-1",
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
                  back={back}
                  onBack={() => {
                    close(selected.id);
                  }}
                  onAddAnother={
                    asks
                      ? () => {
                          onAdding?.({});
                        }
                      : undefined
                  }
                  redraw={redraw}
                  onRedraw={asks ? undefined : onRedraw}
                  redrawing={redrawing}
                  onShow={onShow}
                  onChange={onChange}
                  onRemove={(id) => {
                    act(id, onRemove);
                  }}
                  onBringBack={(id) => {
                    act(id, onBringBack);
                  }}
                  words={words}
                />
              ) : (
                <>
                  {added.length > 0 ? (
                    <Items title={edit.add.added} count={added.length}>
                      {added.map((shape) => (
                        <SiteItem
                          key={shape.id}
                          added
                          shape={shape}
                          words={words}
                          {...handlers}
                        />
                      ))}
                    </Items>
                  ) : null}
                  {removed.length > 0 ? (
                    <Items title={edit.removed} count={removed.length}>
                      {removed.map((shape) => (
                        <SiteItem
                          key={shape.id}
                          removed
                          shape={shape}
                          words={words}
                          {...handlers}
                        />
                      ))}
                    </Items>
                  ) : null}
                  <Items
                    ref={onSiteList}
                    title={edit.onSite}
                    count={onSite.length}
                  >
                    {onSite.map((shape) => (
                      <SiteItem
                        key={shape.id}
                        shape={shape}
                        words={words}
                        {...handlers}
                      />
                    ))}
                  </Items>
                </>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2 border-t border-default px-4 py-3">
              <p className="flex-1 text-sm text-muted tabular-nums">
                {changes === 0
                  ? edit.unsaved.none
                  : plural(changes, edit.unsaved)}
              </p>
              <Button
                variant="primary"
                size={size === "desktop" ? "md" : "lg"}
                loading={saving}
                disabled={changes === 0}
                onClick={onSave}
              >
                {fill(edit.save, { revision: String(nextRevision) })}
              </Button>
            </div>
          </div>
          <div
            className={cn(
              "relative min-h-0 min-w-0 *:min-h-0",
              isOnMap ? "flex-1" : "flex-2",
            )}
          >
            {map}
          </div>
        </div>
      </div>
    </div>
  );
}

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
 * For a panel that scrolls: keeps the list where it is on the screen when
 * what is above it grows, and when what is above it changes out of sight.
 * What was `added` comes above it in sight of someone at the top. While the
 * panel is hidden its place is kept, for when it is back.
 */
function useSteadyList(added: number) {
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);
  const last = useRef<number>(undefined);
  const lastAdded = useRef(added);
  const place = useRef(0);
  const away = useRef(false);
  useLayoutEffect(() => {
    if (panel.current && list.current && panel.current.clientHeight === 0) {
      away.current = true;
      return;
    }
    const was = last.current;
    const more = added > lastAdded.current;
    last.current = undefined;
    lastAdded.current = added;
    if (!panel.current || !list.current) {
      away.current = false;
      return;
    }
    // Not every browser keeps it.
    if (away.current) panel.current.scrollTop = place.current;
    away.current = false;
    const { scrollTop } = panel.current;
    const top =
      list.current.getBoundingClientRect().top -
      panel.current.getBoundingClientRect().top +
      scrollTop;
    last.current = top;
    if (was === undefined || top === was || (more && scrollTop === 0)) return;
    if (top > was || was < scrollTop)
      panel.current.scrollBy({ top: top - was, behavior: "instant" });
  });
  const onScroll = () => {
    if (panel.current && list.current && !away.current)
      place.current = panel.current.scrollTop;
  };
  return { panel, list, onScroll };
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

/**
 * The selected plot or obstacle: its name, its facts, and Remove for an
 * obstacle. One that was just drawn leads on to the next.
 */
function Selected({
  shape,
  back,
  onBack,
  onAddAnother,
  redraw,
  onRedraw,
  redrawing,
  onShow,
  onChange,
  onRemove,
  onBringBack,
  words,
}: Pick<
  EditSiteProps,
  | "onShow"
  | "onChange"
  | "onRemove"
  | "onBringBack"
  | "onRedraw"
  | "redrawing"
  | "words"
> & {
  shape: SiteShape;
  back: Ref<HTMLButtonElement>;
  onBack: () => void;
  onAddAnother?: () => void;
  redraw: Ref<HTMLButtonElement>;
}) {
  const { edit } = words;
  const removed = shape.use === "left-out";
  return (
    <div className="grid gap-4 p-4">
      <RecordHead
        ref={back}
        shape={shape}
        back={edit.all}
        onBack={onBack}
        onShow={onShow}
        words={words}
      />
      {removed ? null : (
        <NameField shape={shape} onChange={onChange} words={words} />
      )}
      {shape.use === "obstacle" ? (
        <ObstacleFacts
          brief={onAddAnother !== undefined}
          shapes={[shape]}
          onChange={onChange}
          words={words}
        />
      ) : (
        <RecordFacts shape={shape} words={words} />
      )}
      {onAddAnother && !removed ? (
        <AddButton another onClick={onAddAnother} words={edit} />
      ) : null}
      {onRedraw && shape.redrawable && !removed && !redrawing ? (
        <Button
          ref={redraw}
          onClick={() => {
            onRedraw(shape.id);
          }}
        >
          <Icon icon={shape.geometry.type === "Point" ? Move : PencilLine} />
          {shape.geometry.type === "Point"
            ? edit.redraw.move
            : edit.redraw.again}
        </Button>
      ) : null}
      {removed ? (
        <Button
          onClick={() => {
            onBringBack(shape.id);
          }}
        >
          {edit.bringBack}
        </Button>
      ) : shape.use === "obstacle" && !redrawing ? (
        <Button
          variant="danger-secondary"
          onClick={() => {
            onRemove(shape.id);
          }}
        >
          <Icon icon={Trash2} />
          {edit.remove}
        </Button>
      ) : null}
    </div>
  );
}
