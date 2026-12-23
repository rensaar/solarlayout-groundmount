"use client";

import type { Ref } from "react";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import type { SiteShape } from "../site-map";
import type { RecordHeadWords } from "./words";

const FORM = {
  Point: "point",
  LineString: "line",
  MultiLineString: "line",
  Polygon: "area",
} as const;

/** What it is drawn as. */
export const formOf = ({ geometry }: SiteShape) => FORM[geometry.type];

/** What it is: "Plot", or "Obstacle · area". */
const kindOf = (shape: SiteShape, { details }: RecordHeadWords) =>
  shape.use === "plot"
    ? details.plot
    : [details.obstacle, details.kind[formOf(shape)]].join(
        details.head.separator,
      );

/** A plot's or an obstacle's name over what the panel says of it, with the way back to the list. */
export function RecordHead({
  shape,
  back,
  onBack,
  onShow,
  words,
  ref,
}: {
  shape: SiteShape;
  /** Where Back goes: "All plots and obstacles". */
  back: string;
  onBack?: () => void;
  /** Flies the map to it. */
  onShow?: (id: string) => void;
  words: RecordHeadWords;
  /** The way back, which gets the focus when the list goes. */
  ref?: Ref<HTMLButtonElement>;
}) {
  const { site } = words;
  return (
    <div className="grid gap-4">
      {onBack ? (
        <Button
          ref={ref}
          variant="ghost"
          size="sm"
          className="-ml-2 justify-self-start"
          onClick={onBack}
        >
          <Icon icon={ArrowLeft} />
          {back}
        </Button>
      ) : null}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold wrap-anywhere text-strong">
            {shape.name}
          </h2>
          <p className="mt-1 text-sm text-muted">{kindOf(shape, words)}</p>
        </div>
        {onShow ? (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={fill(site.show.label, { name: shape.name })}
            onClick={() => {
              onShow(shape.id);
            }}
          >
            <Icon icon={LocateFixed} />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
