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
import { Trash2 } from "lucide-react";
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
  const { panel, list: onSiteList } = useSteadyList();
  const back = useRef<HTMLButtonElement>(null);
  const { edit } = words;
  const removed = shapes.filter((shape) => shape.use === "left-out");
  const onSite = [
    ...shapes.filter((shape) => shape.use === "obstacle"),
    ...shapes.filter((shape) => shape.use === "plot"),
  ];
  const selected = shapes.find((shape) => shape.id === selectedId);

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
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-5 @tablet/review:grid-cols-review-summary @tablet/review:grid-rows-1">
          <div className="row-span-3 row-start-3 flex min-h-0 min-w-0 flex-col border-t border-default bg-surface @tablet/review:row-span-1 @tablet/review:row-start-1 @tablet/review:border-t-0 @tablet/review:border-r">
            <div
              ref={panel}
              key={selected ? "one" : "all"}
              className="min-h-0 flex-1 overflow-y-auto text-md text-default"
              // `useSteadyList` does this, also where the browser does not.
              style={{ overflowAnchor: "none" }}
            >
              {selected ? (
                <Selected
                  key={selected.id}
                  shape={selected}
                  back={back}
                  onBack={() => {
                    close(selected.id);
                  }}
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
          <div className="relative row-span-2 row-start-1 min-h-0 min-w-0 *:min-h-0 @tablet/review:col-start-2 @tablet/review:row-span-1">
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
 */
function useSteadyList() {
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);
  const last = useRef<number>(undefined);
  useLayoutEffect(() => {
    const was = last.current;
    last.current = undefined;
    if (!panel.current || !list.current) return;
    const { scrollTop } = panel.current;
    const top =
      list.current.getBoundingClientRect().top -
      panel.current.getBoundingClientRect().top +
      scrollTop;
    last.current = top;
    if (was === undefined || top === was) return;
    if (top > was || was < scrollTop)
      panel.current.scrollBy({ top: top - was, behavior: "instant" });
  });
  return { panel, list };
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

/** The selected plot or obstacle: its name, its facts, and Remove for an obstacle. */
function Selected({
  shape,
  back,
  onBack,
  onShow,
  onChange,
  onRemove,
  onBringBack,
  words,
}: Pick<
  EditSiteProps,
  "onShow" | "onChange" | "onRemove" | "onBringBack" | "words"
> & {
  shape: SiteShape;
  back: Ref<HTMLButtonElement>;
  onBack: () => void;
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
        <ObstacleFacts shapes={[shape]} onChange={onChange} words={words} />
      ) : (
        <RecordFacts shape={shape} words={words} />
      )}
      {removed ? (
        <Button
          onClick={() => {
            onBringBack(shape.id);
          }}
        >
          {edit.bringBack}
        </Button>
      ) : shape.use === "obstacle" ? (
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
