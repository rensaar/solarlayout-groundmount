import type { ReactNode } from "react";
import { ImageOff, X } from "lucide-react";
import { Button, cn, Icon, Spinner } from "@rensaar/ui";
import type { ImageryState } from "./use-imagery";
import type { MapBaseWords } from "./words";

/** The imagery's credit, word for word as its supplier asks. */
export function MapAttribution({ children }: { children: string }) {
  return (
    <p
      data-chrome="attribution"
      className="absolute right-0 bottom-0 z-sticky m-0 max-w-full rounded-tl-sm bg-surface-overlay px-2 py-0.5 font-sans text-2xs text-default @max-tablet/map:left-0 @max-tablet/map:rounded-none @max-tablet/map:text-center"
    >
      {children}
    </p>
  );
}

/** One line over the map: what is loading, or what to do. */
export function MapStatus({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    // Always there, so a screen reader hears what appears in it.
    <div
      role="status"
      className={cn(
        "pointer-events-none absolute inset-x-3 top-canvas-beside-tools z-sticky flex justify-center",
        className,
      )}
    >
      {children ? (
        <div
          // The next fit goes under it. The map never moves because it came.
          data-chrome="top"
          className="pointer-events-auto flex items-center gap-2 rounded-md py-1.5 pr-3 pl-3 font-sans text-sm text-strong glass-chrome has-[button]:pr-1.5"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Says that the imagery is slow, or that it did not come. */
export function ImageryStatus({
  state,
  onRetry,
  onDismiss,
  words,
}: {
  state: ImageryState;
  onRetry: () => void;
  onDismiss: () => void;
  words: MapBaseWords["imagery"];
}) {
  return (
    <MapStatus>
      {state === "loading" ? (
        <>
          <Spinner size="sm" role="presentation" aria-hidden="true" />
          {words.loading}
        </>
      ) : state === "failed" ? (
        <>
          <Icon icon={ImageOff} className="text-warning" />
          {words.failed}
          <Button variant="ghost" size="sm" onClick={onRetry}>
            {words.retry}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={words.dismiss}
            onClick={onDismiss}
          >
            <Icon icon={X} />
          </Button>
        </>
      ) : null}
    </MapStatus>
  );
}
