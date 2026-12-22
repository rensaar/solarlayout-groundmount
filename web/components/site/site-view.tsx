"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { FileUp } from "lucide-react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ToastViewport,
} from "@rensaar/ui";
import { ReviewBar, ReviewLayout } from "@solarlayout/ui/site/review-layout";
import {
  SiteMap,
  type SiteMapHandle,
  type SiteMapLayers,
  type SiteShape,
} from "@solarlayout/ui/site/site-map";
import {
  type SiteRevision,
  SiteRevisions,
} from "@solarlayout/ui/site/site-revisions";
import { SiteSummary } from "@solarlayout/ui/site/site-summary";
import {
  originalFileOf,
  startSiteEdit,
} from "@/app/(app)/projects/site-actions";
import { siteImagery } from "@/lib/imagery";
import type { SiteImportOverview } from "@/domain/site";
import { messages } from "@/lib/messages";
import { projectPath, reviewPath } from "@/lib/routes";
import { ChangeInProgress } from "./change-in-progress";
import { LandUpload } from "./land-upload";

const p = messages.site.page;

const LAYERS: SiteMapLayers = {
  ground: "imagery",
  labels: true,
  preview: false,
  leftOut: true,
};

export interface SiteViewProps {
  projectId: string;
  /** "[Project name] · revision 1 · 112.4 ha". */
  description: string;
  siteId: string;
  shapes: SiteShape[];
  /** In square metres. */
  area: number;
  /** In square metres, and only when plots share land. */
  sumOfPlotAreas?: number;
  /** In metres. */
  outerEdge: number;
  revisions: SiteRevision[];
  buildable: { areas: SiteShape["geometry"][]; area: number; total: string };
  /** The largest land file, in bytes; null for a role that may not upload. */
  limit: number | null;
  /** The project's open draft, or null. While there is one, no other change starts here. */
  inProgress: SiteImportOverview | null;
  /** The project is archived, so the page offers no change. */
  archived: boolean;
}

/**
 * A project's site on its map: the current revision's plots and obstacles,
 * with its figures and its history beside the map. From here a person
 * imports a new file or edits names and facts; each opens a review, and
 * the site changes only when that review is confirmed. Until then the page
 * offers only the way back to the review. The site of an archived project is
 * read only.
 */
export function SiteView({
  projectId,
  description,
  siteId,
  shapes,
  area,
  sumOfPlotAreas,
  outerEdge,
  revisions,
  buildable,
  limit,
  inProgress,
  archived,
}: SiteViewProps) {
  const router = useRouter();
  const mapRef = useRef<SiteMapHandle>(null);
  const editKey = useRef(crypto.randomUUID());
  const [, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [panel, setPanel] = useState("site");
  const [layers, setLayers] = useState(LAYERS);
  const [importing, setImporting] = useState(false);
  // Next.js keeps this page's state while it is hidden (Cache Components), and
  // an import leaves it by a redirect, mid-upload. The window closes as the
  // page hides, so a person who comes back finds the site, not a stale upload.
  useLayoutEffect(() => () => setImporting(false), []);

  function edit() {
    startTransition(() =>
      startSiteEdit({ projectId, idempotencyKey: editKey.current }),
    );
  }

  async function download(revision: SiteRevision) {
    const url = await originalFileOf({ siteId, number: revision.number });
    if (url !== null) window.location.assign(url);
  }

  return (
    <>
      <ReviewLayout
        words={messages.site}
        className="h-full"
        bar={
          <ReviewBar
            words={messages.site}
            title={p.title}
            description={description}
            onBack={() => router.push(projectPath(projectId))}
            backLabel={p.back}
            {...(archived
              ? {}
              : inProgress
                ? {
                    primary: {
                      label: messages.site.inReview.action,
                      onClick: () =>
                        router.push(reviewPath(projectId, inProgress.id)),
                    },
                  }
                : {
                    secondary: {
                      label: p.edit,
                      menuLabel: p.edit,
                      onClick: edit,
                    },
                    primary: {
                      label: p.import,
                      shortLabel: p.importShort,
                      icon: FileUp,
                      onClick: () => setImporting(true),
                    },
                  })}
          />
        }
        map={
          <SiteMap
            words={messages.site}
            className="h-full"
            mapRef={mapRef}
            shapes={shapes}
            selectedIds={selectedIds}
            onSelectedIdsChange={setSelectedIds}
            tools={false}
            layers={layers}
            onLayersChange={setLayers}
            imagery={siteImagery}
            buildable={{ areas: buildable.areas, total: buildable.total }}
            toasts={<ToastViewport within="map" />}
          />
        }
        panels={[
          {
            id: "site",
            label: p.panels.site,
            content: (
              <>
                {inProgress ? (
                  <div className="p-4">
                    <ChangeInProgress draft={inProgress} held={archived} />
                  </div>
                ) : null}
                <SiteSummary
                  words={messages.site}
                  shapes={shapes}
                  area={area}
                  sumOfPlotAreas={sumOfPlotAreas}
                  outerEdge={outerEdge}
                  buildable={{
                    area: buildable.area,
                    shown: layers.preview,
                    onShownChange: (shown) =>
                      setLayers({ ...layers, preview: shown }),
                  }}
                  selectedIds={selectedIds}
                  onSelect={(id) => setSelectedIds([id])}
                  onClear={() => setSelectedIds([])}
                  onShow={(id) => mapRef.current?.zoomTo([id])}
                  onEditFacts={inProgress || archived ? undefined : edit}
                />
              </>
            ),
          },
          {
            id: "revisions",
            label: p.panels.revisions,
            count: revisions.length,
            content: (
              <SiteRevisions
                words={messages.site}
                revisions={revisions}
                onDownload={(revision) => void download(revision)}
              />
            ),
          },
        ]}
        panel={panel}
        onPanelChange={setPanel}
      />
      <Dialog open={importing} onOpenChange={setImporting}>
        <DialogContent>
          <DialogHeader closeLabel={messages.states.close}>
            <DialogTitle>{p.importDialog.title}</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <DialogDescription>{p.importDialog.body}</DialogDescription>
            {limit === null ? (
              <Alert tone="danger" title={messages.site.upload.failed}>
                {messages.site.upload.denied}
              </Alert>
            ) : (
              <LandUpload projectId={projectId} limit={limit} />
            )}
          </DialogBody>
          <DialogActions>
            <Button variant="secondary" onClick={() => setImporting(false)}>
              {p.importDialog.cancel}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
