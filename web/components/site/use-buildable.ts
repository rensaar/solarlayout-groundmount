import { useEffect, useMemo, useState } from "react";
import type { BuildableAreaNow } from "@solarlayout/ui/site/buildable-area";
import type {
  SiteMapLayers,
  SiteMapProps,
} from "@solarlayout/ui/site/site-map";
import {
  buildableNow,
  type BuildableRead,
  hasBuildable,
} from "@/application/site/buildable";
import { buildableShown } from "@/application/site/view";
import type { DraftBuildableAreaPreview, SiteImport } from "@/domain/site";
import { messages } from "@/lib/messages";
import { newestOnly } from "@/lib/newest-only";
import { buildablePath } from "@/lib/routes";
import { freshSession } from "@/lib/session";
import { MAP_LAYERS } from "./map-layers";

type Question = { path: string; version: number };

/**
 * Reads the area with a request of its own. The browser sends Server Actions
 * one after another, so an action that takes seconds would hold up the next
 * change and Save.
 */
async function read({
  path,
}: Question): Promise<DraftBuildableAreaPreview | undefined> {
  if ((await freshSession()) !== "fresh") return undefined;
  try {
    const response = await fetch(path);
    return response.ok
      ? ((await response.json()) as DraftBuildableAreaPreview)
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A draft's buildable area, for the panel and the map, worked out again after
 * each change while [isShown]. One question is on its way at a time, so quick
 * changes do not pile up work that takes seconds.
 */
export function useBuildable(
  projectId: string,
  draft: Pick<SiteImport, "id" | "version" | "readiness">,
  isShown = true,
): {
  panel: {
    area: BuildableAreaNow;
    shown: boolean;
    onShownChange: (shown: boolean) => void;
  };
  map: Pick<SiteMapProps, "buildable" | "layers" | "onLayersChange">;
} {
  const [layers, setLayers] = useState<SiteMapLayers>(MAP_LAYERS);
  const [last, setLast] = useState<BuildableRead>();
  const [questions] = useState(() =>
    newestOnly(read, ({ version }: Question, answer) =>
      setLast({ askedFor: version, answer }),
    ),
  );
  const { id, version } = draft;
  const asks = isShown && hasBuildable(draft);
  useEffect(() => {
    if (!asks) return;
    questions.ask({ path: buildablePath(projectId, id), version });
    return () => questions.drop();
  }, [questions, asks, projectId, id, version]);

  const now = buildableNow(draft, last);
  const buildable = useMemo(() => {
    if (!isShown || now === "notReady" || now === "failed") return undefined;
    // The map stays as it is, without the old area, until the new one is here.
    if (now === "updating")
      return { areas: [], total: messages.site.site.preview.updating };
    const { areas, total } = buildableShown(now);
    return { areas, total };
  }, [isShown, now]);
  return {
    panel: {
      area: typeof now === "string" ? now : now.area.value,
      shown: layers.preview,
      onShownChange: (preview) => setLayers({ ...layers, preview }),
    },
    map: { buildable, layers, onLayersChange: setLayers },
  };
}
