// @ts-nocheck
// Read side of the heatmap feature: thin typed wrappers over the hm_* Postgres functions
// (which check access themselves and do the aggregation).
import { supabase } from "@/integrations/supabase/client";

export type Device = "desktop" | "tablet" | "mobile";
export const DEVICES: Device[] = ["desktop", "tablet", "mobile"];

export type Status = { events: number; sessions: number; lastEventAt: string | null };
export type PageRow = { url: string; device: Device; sessions: number; clicks: number };
export type Snapshot = { html: string; vw: number; vh: number | null; takenAt: string };
export type Point = { x: number; y: number; n: number };
export type HeatmapData = {
  points: Point[]; // x: fraction of page width, y: document px
  dims: { dh: number | null; vw: number | null; dw: number | null; vh: number | null }; // averages over the recorded visits
  visitors: number;
  clicks: number;
  misclicks: { total: number; dead: number };
  rage: { points: Point[]; bursts: number; visitors: number };
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const hmApi = {
  status: (key: string) => rpc<Status>("hm_status", { _key: key }),
  pages: async (key: string): Promise<PageRow[]> =>
    (await rpc<PageRow[]>("hm_pages", { _key: key })).map((r) => ({ ...r, sessions: Number(r.sessions), clicks: Number(r.clicks) })),
  /** The saved copy of a page, or null if there isn't one. */
  snapshot: (key: string, url: string, device: Device) => rpc<Snapshot | null>("hm_snapshot", { _key: key, _url: url, _device: device }),
  heatmap: (key: string, url: string, device: Device) => rpc<HeatmapData>("hm_heatmap", { _key: key, _url: url, _device: device, _type: "click" }),
};
