"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ToastViewport } from "@rensaar/ui";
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
import { originalFileOf } from "@/components/site/actions";
import { siteImagery } from "@/lib/imagery";
import type { SiteImportOverview } from "@/domain/site";
import { messages } from "@/lib/messages";
import { projectPath, reviewPath } from "@/lib/routes";
import { ChangeInProgress, continueLabel } from "./change-in-progress";
import { ChangeSite, useSiteEdit } from "./change-site";
import { useLegend } from "./use-legend";

const p = messages.site.page;

const LAYERS: SiteMapLayers = {
  ground: "imagery",
  labels: true,
  preview: false,
  leftOut: true,
};

export interface SiteViewProps {
  project: { id: string; name: string };
  /** "[Project name] · revision 1 · 112.4 ha". */
  description: string;
  site: { id: string; version: number };
  shapes: SiteShape[];
  /** In square metres. */
  area: number;
  /** In square metres, and only when plots share land. */
  sumOfPlotAreas?: number;
  /** In metres. */
  outerEdge: number;
  /** The setback of the site for all its plots, in metres. */
  plotSetback: number;
  revisions: SiteRevision[];
  buildable: { areas: SiteShape["geometry"][]; area: number; total: string };
  /** The largest land file, in bytes; null for a role that may not upload. */
  limit: number | null;
  /** The project's open draft, or null. While there is one, no other change starts here. */
  inProgress: SiteImportOverview | null;
  /** The project is archived, so the page offers no change. */
  archived: boolean;
  /** The person's role may change the site. */
  mayChange: boolean;
}

/**
 * A project's site on its map: the current revision's plots and obstacles,
 * with its figures and its history beside the map. From here a person
 * changes the site or removes it. While an import is in review, the page
 * offers only the way back to it. The site of an archived project is read
 * only.
 */
export function SiteView({
  project,
  description,
  site,
  shapes,
  area,
  sumOfPlotAreas,
  outerEdge,
  plotSetback,
  revisions,
  buildable,
  limit,
  inProgress,
  archived,
  mayChange,
}: SiteViewProps) {
  const router = useRouter();
  const mapRef = useRef<SiteMapHandle>(null);
  const edit = useSiteEdit(project.id);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const legend = useLegend();
  const [panel, setPanel] = useState("site");
  const [layers, setLayers] = useState(LAYERS);

  async function download(revision: SiteRevision) {
    const url = await originalFileOf({
      siteId: site.id,
      number: revision.number,
    });
    if (url) window.location.assign(url);
  }

  return (
    <>
      <ReviewLayout
        words={messages.site}
        className="h-full"
        bar={
          <ReviewBar
            title={p.title}
            description={description}
            onBack={() => router.push(projectPath(project.id))}
            backLabel={p.back}
            {...(inProgress && !archived
              ? {
                  primary: {
                    label: continueLabel(inProgress),
                    onClick: () =>
                      router.push(reviewPath(project.id, inProgress.id)),
                  },
                }
              : {})}
            actions={
              mayChange && !archived ? (
                <ChangeSite
                  inBar
                  project={project}
                  site={site}
                  revisions={revisions.length}
                  inProgress={inProgress}
                  limit={limit}
                />
              ) : undefined
            }
          />
        }
        map={
          <SiteMap
            {...legend}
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
        showing={selectedIds[0]}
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
                  plotSetback={plotSetback}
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
                  {...(inProgress || archived || !mayChange
                    ? {}
                    : {
                        onEditFacts: (land) => edit({ land, remove: false }),
                        onRemoveObstacle: (land) =>
                          edit({ land, remove: true }),
                      })}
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
    </>
  );
}
