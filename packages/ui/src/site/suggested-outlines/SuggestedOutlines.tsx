"use client";

import { type ComponentPropsWithRef, useId } from "react";
import { Maximize2 } from "lucide-react";
import { Badge, Button, Checkbox, cn, Icon } from "@rensaar/ui";
import { fill, plural } from "../../lib/words";
import type { SuggestedOutlinesWords } from "./words";

/** 1 outline that may be the site's boundary. All of it is the API's answer. */
export interface SuggestedOutline {
  number: number;
  /** Its name in the file, when it has one. */
  name?: string;
  /** The file's folders it is in, outermost first. */
  folder: readonly string[];
  /** Its area, written out: "1,602.3 ha". */
  area: string;
  /** How many lines it is joined from. 0 for an area. */
  joinedFrom: number;
  /** It is a plot already. */
  accepted: boolean;
  /** Why it cannot be accepted. Without it, it can. */
  cannotAccept?: string;
}

/** What an outline is called, here and on the map. */
export const outlineName = (
  { outlines }: SuggestedOutlinesWords,
  { name, number }: Pick<SuggestedOutline, "name" | "number">,
): string => name ?? fill(outlines.unnamed, { number: String(number) });

export interface SuggestedOutlinesProps extends Omit<
  ComponentPropsWithRef<"section">,
  "children"
> {
  words: SuggestedOutlinesWords;
  /** In the API's order, the largest first. */
  outlines: readonly SuggestedOutline[];
  /** The numbers of the ones chosen to accept. The page draws them on the map. */
  chosen: readonly number[];
  onChosenChange: (numbers: number[]) => void;
  /** Accept was pressed, for the chosen ones. */
  onAccept: (numbers: number[]) => void;
  /** Fly the map to 1. */
  onShow: (number: number) => void;
  /** A change is on its way: Accept waits. */
  pending?: boolean;
}

/**
 * The outlines that may be the site's boundary, the largest first, each with
 * its folder and its area. People choose 1 or several and accept them as
 * plots. One that cannot be accepted says why and has no checkbox.
 */
export function SuggestedOutlines({
  words,
  outlines,
  chosen,
  onChosenChange,
  onAccept,
  onShow,
  pending = false,
  className,
  ...props
}: SuggestedOutlinesProps) {
  const titleId = useId();
  const { title, body, joined, accepted, show, accept } = words.outlines;
  const open = outlines.filter((it) => !it.accepted && !it.cannotAccept);
  // One that was accepted since is not waiting to be.
  const waiting = open
    .filter((it) => chosen.includes(it.number))
    .map((it) => it.number);

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex min-h-0 min-w-0 flex-col bg-surface font-sans text-md text-default",
        className,
      )}
      {...props}
    >
      <div className="grid shrink-0 gap-1 border-b border-default px-4 py-3">
        <h2 id={titleId} className="font-semibold text-strong">
          {title}
        </h2>
        <p className="text-sm text-muted">{body}</p>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {outlines.map((outline) => {
          const name = outlineName(words, outline);
          // The area is what people choose by. The innermost folder says
          // where it is; the path above it is much the same for each.
          const details = (
            <>
              {[
                outline.area,
                outline.joinedFrom > 0
                  ? plural(outline.joinedFrom, joined)
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              <span className="block">{outline.folder.at(-1)}</span>
            </>
          );
          const choosable = !outline.accepted && !outline.cannotAccept;
          return (
            <li
              key={outline.number}
              className="flex items-start gap-2 border-b border-default px-4 py-2"
            >
              <div className="min-w-0 flex-1 wrap-anywhere">
                {choosable ? (
                  <Checkbox
                    checked={chosen.includes(outline.number)}
                    description={details}
                    onCheckedChange={(on) => {
                      onChosenChange(
                        on
                          ? [...chosen, outline.number]
                          : chosen.filter((n) => n !== outline.number),
                      );
                    }}
                  >
                    {name}
                  </Checkbox>
                ) : (
                  <div className="grid gap-1 py-1">
                    <p className="flex flex-wrap items-center gap-2 text-strong">
                      {name}
                      {outline.accepted ? (
                        <Badge tone="success">{accepted}</Badge>
                      ) : null}
                    </p>
                    <p className="text-sm text-muted">{details}</p>
                    {outline.accepted ? null : (
                      <p className="text-sm">{outline.cannotAccept}</p>
                    )}
                  </div>
                )}
              </div>
              <Button
                iconOnly
                variant="ghost"
                size="sm"
                aria-label={fill(show, { name })}
                onClick={() => {
                  onShow(outline.number);
                }}
              >
                <Icon icon={Maximize2} />
              </Button>
            </li>
          );
        })}
      </ul>
      {open.length > 0 ? (
        <div className="shrink-0 border-t border-default px-4 py-3">
          <Button
            variant="primary"
            block
            disabled={waiting.length === 0 || pending}
            onClick={() => {
              onAccept(waiting);
            }}
          >
            {waiting.length === 0
              ? accept.none
              : plural(waiting.length, accept)}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
