import { useId } from "react";
import { Switch } from "@rensaar/ui";
import { formatArea } from "../size";

/** The part of the app's catalog that the buildable area shows. */
export interface BuildableAreaWords {
  site: {
    preview: {
      title: string;
      switch: string;
      body: string;
      /** While it is worked out again after a change. */
      updating: string;
      /** For a draft that cannot be saved yet. */
      notReady: string;
      /** It could not be read. */
      failed: string;
    };
  };
}

/** Its figure in square metres, or why there is none now. */
export type BuildableAreaNow = number | "updating" | "notReady" | "failed";

export interface BuildableAreaProps {
  words: BuildableAreaWords;
  area: BuildableAreaNow;
  /** Whether the map shows it. */
  shown: boolean;
  onShownChange: (shown: boolean) => void;
  /** Its heading's level: h3 below the title of a step. */
  heading?: "h2" | "h3";
  className?: string;
}

/** The land left to build on with the site's setbacks, and the switch that shows it on the map. */
export function BuildableArea({
  words,
  area,
  shown,
  onShownChange,
  heading: Heading = "h2",
  className,
}: BuildableAreaProps) {
  const { preview } = words.site;
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mb-2 flex items-center gap-2">
        <Heading
          id={id}
          className="flex-1 text-sm leading-md font-semibold text-strong"
        >
          {preview.title}
        </Heading>
        <Switch checked={shown} onCheckedChange={onShownChange}>
          <span className="sr-only">{preview.switch}</span>
        </Switch>
      </div>
      <p role="status" className="text-sm text-muted">
        {typeof area === "number" ? (
          <>
            <b className="text-md font-semibold text-strong tabular-nums">
              {formatArea(area)}
            </b>{" "}
            {preview.body}
          </>
        ) : (
          preview[area]
        )}
      </p>
    </section>
  );
}
