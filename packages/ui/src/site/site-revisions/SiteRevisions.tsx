import type { ComponentPropsWithRef } from "react";
import { Download, File, History } from "lucide-react";
import { Badge, Button, cn, formatFileSize, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import type { SiteRevisionsWords } from "./words";

/** One version of a site. It never changes. */
export interface SiteRevision {
  number: number;
  /** When it was made, as your app writes times: "17 Dec 2026, 14:32". */
  time: string;
  /** Who made it. */
  by: string;
  /** The file it came from. */
  file?: {
    name: string;
    /** "KMZ". */
    type: string;
    /** In bytes. */
    size: number;
    /** "WGS 84". */
    coordinateSystem: string;
    /** "±0.5 m". */
    accuracy?: string;
    /** "2 Dec 2026". */
    surveyed?: string;
  };
  /** The revision whose names and facts were edited, when there is no file. */
  editedFrom?: number;
}

export interface SiteRevisionsProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: SiteRevisionsWords;
  /** In any order. The highest number is the current one. */
  revisions: readonly SiteRevision[];
  /** Give the person the file exactly as it was uploaded, under its own name. */
  onDownload: (revision: SiteRevision) => void;
}

const META = "flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted tabular-nums";
const SOURCE = "inline-flex min-w-0 items-center gap-1 wrap-anywhere";

/** How a site came to be: its revisions, newest first, with their files. */
export function SiteRevisions({
  words,
  revisions,
  onDownload,
  className,
  ...props
}: SiteRevisionsProps) {
  const { revisions: w } = words;
  const newest = [...revisions].sort((a, b) => b.number - a.number);
  return (
    <div
      className={cn("bg-surface font-sans text-md text-default", className)}
      {...props}
    >
      <ul aria-label={w.label}>
        {newest.map((revision, i) => {
          const { number, file, editedFrom } = revision;
          const { accuracy, surveyed: date } = file ?? {};
          const source =
            accuracy && date
              ? fill(w.accuracySurveyed, { accuracy, date })
              : accuracy
                ? fill(w.accuracy, { accuracy })
                : date
                  ? fill(w.surveyed, { date })
                  : undefined;
          return (
            <li
              key={number}
              className="grid gap-0.5 px-4 py-3 not-last:border-b not-last:border-default"
            >
              <div className="flex min-h-control-sm items-center gap-2 font-medium text-strong">
                {fill(w.title, { number: String(number) })}
                {i === 0 ? <Badge tone="brand">{w.current}</Badge> : null}
                {file ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    title={w.downloadTip}
                    aria-label={fill(w.download, {
                      file: file.name,
                      number: String(number),
                    })}
                    className="ml-auto"
                    onClick={() => {
                      onDownload(revision);
                    }}
                  >
                    <Icon icon={Download} />
                  </Button>
                ) : null}
              </div>
              <p className={META}>
                <span>{revision.time}</span>
                <span>{revision.by}</span>
              </p>
              {file ? (
                <p className={META}>
                  <span className={SOURCE}>
                    <Icon icon={File} size="sm" className="shrink-0" />
                    {file.name}
                  </span>
                  <span>
                    {fill(w.file, {
                      type: file.type,
                      size: formatFileSize(file.size),
                      coordinateSystem: file.coordinateSystem,
                    })}
                  </span>
                  {source ? <span>{source}</span> : null}
                </p>
              ) : (
                <p className={META}>
                  {editedFrom === undefined ? null : (
                    <span className={SOURCE}>
                      <Icon icon={History} size="sm" className="shrink-0" />
                      {fill(w.edited, { number: String(editedFrom) })}
                    </span>
                  )}
                  <span>{w.noFile}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="px-4 py-3 text-sm text-muted">{w.note}</p>
    </div>
  );
}
