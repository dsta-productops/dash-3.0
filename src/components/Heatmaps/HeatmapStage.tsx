// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { drawHeat } from "@/heatmap/drawHeat";
import type { Device, HeatmapData, Snapshot } from "@/heatmap/api";
import { prepareSnapshot } from "@/heatmap/snapshotHtml";

// Fallback widths when nothing was recorded, per device bucket (matches the tracker's device buckets).
const FALLBACK_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 900, mobile: 390 };
// Click positions are in the visitors' layout pixels, so the page must be laid out at their width, not a fixed one.
const MIN_W = 320, MAX_W = 4000;
// The server bins clicks into bands (10px for heat, 20px for rage clicks) and reports each band's top edge.
const HEAT_BAND = 10, RAGE_BAND = 20;

type Props = {
  url: string;
  device: Device;
  data: HeatmapData | null;
  /** The saved copy of the page: undefined while loading, null if there isn't one (the live page is shown instead). */
  snapshot: Snapshot | null | undefined;
};

/** The page preview with the heat layer and rage-click markers on top. */
export function HeatmapStage({ url, device, data, snapshot }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Paths with ids / emails are stored redacted (/users/:id), so there is no real page to load.
  const redacted = /\/:(id|email)(\/|$)/.test(new URL(url).pathname);

  const w = Math.min(MAX_W, Math.max(MIN_W, data?.dims?.dw ?? data?.dims?.vw ?? FALLBACK_WIDTH[device]));
  const h = Math.max(data?.dims?.dh ?? 1000, 600);
  const scale = containerWidth ? Math.min(1, containerWidth / w) : 1;

  // The saved page, made safe and with vh units turned into pixels using the window the visitors had.
  const snapDoc = useMemo(
    () => (snapshot && data ? prepareSnapshot(snapshot.html, { w, vh: data?.dims?.vh ?? snapshot.vh }) : null),
    [snapshot, data, w],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    drawHeat(ctx, w, h, data.points.map((p) => ({ ...p, y: p.y + HEAT_BAND / 2 })));  // draw at the middle of each band
  }, [data, w, h]);

  return (
    <div ref={wrapRef} className="w-full overflow-hidden rounded-md border bg-muted">
      <div className="mx-auto" style={{ width: w * scale, height: h * scale }}>
        <div className="relative origin-top-left bg-white" style={{ width: w, height: h, transform: `scale(${scale})` }}>
          {/* sandbox="" = no scripts, unique origin: a saved (or forged) page can't run code or reach the dashboard. */}
          {!redacted && snapDoc && (
            <iframe title={`Saved copy of ${url}`} srcDoc={snapDoc} sandbox="" scrolling="no"
              className="pointer-events-none block h-full w-full border-0 bg-white" />
          )}
          {/* No snapshot: the live page. No allow-scripts, so its own tracker can't record this dashboard view. */}
          {!redacted && snapshot === null && (
            <iframe title={`Preview of ${url}`} src={url} sandbox="allow-same-origin" scrolling="no"
              className="pointer-events-none block h-full w-full border-0" />
          )}
          <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ width: w, height: h }} />
          {data?.rage.points.map((p) => (
            <span
              key={`${p.x}-${p.y}`}
              aria-hidden="true"
              className="pointer-events-none absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-600 bg-red-500/10"
              style={{ left: p.x * w, top: p.y + RAGE_BAND / 2 }}
            />
          ))}
          {redacted && (
            <Alert className="absolute left-4 right-4 top-4 w-auto">
              <AlertTitle>No page preview</AlertTitle>
              <AlertDescription>
                This page's address contained personal identifiers, so it was stored without them and can't be loaded.
                The heat layer is shown on a blank page.
              </AlertDescription>
            </Alert>
          )}
          {(!data || (snapshot === undefined && !redacted)) && <Skeleton className="absolute inset-0 rounded-none" />}
        </div>
      </div>
    </div>
  );
}
