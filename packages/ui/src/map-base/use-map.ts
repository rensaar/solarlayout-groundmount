"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { Map as MapLibre, StyleSpecification } from "maplibre-gl";
import { type Bounds, boundsOf } from "./geometry";
import { applyStyle } from "./map-engine";
import { loadMapFonts } from "./map-fonts";
import { type MapContent, mapStyle } from "./map-style";
import { type MapTokens, readMapTokens } from "./map-tokens";
import type { MapGeometry, MapImagery } from "./types";
import { workerUrl } from "./worker-url";

export interface Camera {
  zoom: number;
  latitude: number;
  /** Degrees the map is turned, clockwise. */
  bearing: number;
}

const MAX_ZOOM = 22;

/** The closest a map goes when it first shows what it holds. */
export const startZoom = (t: MapTokens): number =>
  t.number("map-detail-zoom") + 2;

export interface MapOptions {
  /** Drawn under everything else. Without it the map is the plain ground. */
  imagery?: MapImagery;
  /**
   * What is drawn over the ground. Keep the same function while it is the
   * same: a new one brings the map to a new style.
   */
  content: (t: MapTokens) => MapContent;
  /** Adds the pictures that the layers ask for. Runs again for a new theme. */
  addImages?: (map: MapLibre, t: MapTokens) => void;
  /** What the map shows first. */
  first: readonly MapGeometry[];
  /** The labels it draws, so that their letters are loaded before it starts. */
  labels: readonly string[];
}

/**
 * MapLibre in an element, for as long as the element is there. It loads on its
 * own, after the page: the map is the heaviest part of one.
 */
export function useMap(
  host: RefObject<HTMLElement | null>,
  options: MapOptions,
) {
  const [map, setMap] = useState<MapLibre | null>(null);
  const [failed, setFailed] = useState(false);
  const [camera, setCamera] = useState<Camera | null>(null);
  /** What the map shows, once it has stopped moving. */
  const [bounds, setBounds] = useState<Bounds>();
  const style = useRef<StyleSpecification | null>(null);
  const latest = useRef(options);

  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const leaving = new AbortController();
    let made: MapLibre | undefined;
    void import("maplibre-gl")
      .then(async ({ Map: Engine, setWorkerUrl }) => {
        const t = readMapTokens(container);
        await loadMapFonts(t, latest.current.labels);
        // The page may have moved on while it waited.
        if (leaving.signal.aborted) return;
        setWorkerUrl(workerUrl());
        const now = latest.current;
        const start = boundsOf(now.first);
        const initial = mapStyle(t, now.imagery, now.content(t));
        const engine = new Engine({
          container,
          style: initial,
          attributionControl: false,
          boxZoom: false,
          keyboard: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxPitch: 0,
          maxZoom: MAX_ZOOM,
          renderWorldCopies: false,
          fadeDuration: t.number("duration-base"),
          ...(start
            ? {
                bounds: [...start] as [number, number, number, number],
                fitBoundsOptions: {
                  padding: t.number("space-4"),
                  maxZoom: startZoom(t),
                },
              }
            : {}),
        });
        made = engine;
        // The element around the map is the one people reach and hear about.
        const canvas = engine.getCanvas();
        for (const name of ["tabindex", "role", "aria-label"])
          canvas.removeAttribute(name);
        const look = () => {
          setCamera({
            zoom: engine.getZoom(),
            latitude: engine.getCenter().lat,
            bearing: engine.getBearing(),
          });
        };
        const settle = () => {
          const b = engine.getBounds();
          setBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
        };
        engine.on("move", look);
        engine.on("moveend", settle);
        engine.on("resize", settle);
        // Not "load": that waits for the imagery, and what is drawn never does.
        engine.once("style.load", () => {
          latest.current.addImages?.(engine, t);
          style.current = initial;
          look();
          settle();
          setMap(engine);
        });
      })
      .catch(() => {
        if (!leaving.signal.aborted) setFailed(true);
      });
    return () => {
      leaving.abort();
      style.current = null;
      made?.remove();
      setMap(null);
    };
  }, [host]);

  // The theme is an attribute on the page, or on a part of it.
  const [theme, setTheme] = useState(0);
  useEffect(() => {
    if (!host.current) return;
    const observer = new MutationObserver(() => {
      setTheme((n) => n + 1);
    });
    let el: Element | null = host.current;
    while (el) {
      if (el.hasAttribute("data-theme") || el === document.documentElement)
        observer.observe(el, { attributeFilter: ["data-theme"] });
      el = el.parentElement;
    }
    return () => {
      observer.disconnect();
    };
  }, [host]);

  const { imagery, content } = options;
  const tiles = imagery?.tiles;
  const tileSize = imagery?.tileSize;
  const maxZoom = imagery?.maxZoom;
  useEffect(() => {
    const container = host.current;
    const from = style.current;
    if (!map || !container || !from) return;
    const t = readMapTokens(container);
    const to = mapStyle(
      t,
      tiles === undefined ? undefined : { tiles, tileSize, maxZoom },
      content(t),
    );
    applyStyle(map, from, to);
    style.current = to;
  }, [host, map, theme, tiles, tileSize, maxZoom, content]);

  useEffect(() => {
    if (!map || !host.current || theme === 0) return;
    latest.current.addImages?.(map, readMapTokens(host.current));
  }, [host, map, theme]);

  return { map, failed, camera, bounds };
}
