// Shared by the public heatmap functions (hm-collect, hm-snapshot). They run on other people's sites, so there is
// no JWT: every request is validated here instead (project exists, sender is an allowed site, page isn't excluded).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { matchesPattern } from "./redact.ts";

// The tracker runs on any origin; the per-project allowed-sites list is the real gate, not CORS.
export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
export const reply = (status: number, body?: Record<string, unknown>) =>
  new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: body ? { ...cors, "content-type": "application/json" } : cors,
  });

export const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

export const num = (v: unknown) => (Number.isFinite(v) ? Math.round(v as number) : 0);
export const clampInt = (v: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, num(v)));
export const deviceOf = (vw: number) => (vw < 768 ? "mobile" : vw < 1100 ? "tablet" : "desktop");

/** The page that sent the request: Origin header, else the Referer's origin. */
export function requestOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (o && o !== "null") return o;
  const r = req.headers.get("referer");
  if (r) { try { return new URL(r).origin; } catch { /* ignore */ } }
  return null;
}

export type SiteRules = { allowed_origins: string[] | null; excluded_paths: string[] | null };

/**
 * Is this request really from a page on an allowed site, and is the page one the owner wants recorded?
 * Returns an error to send back, or whether the page is excluded (callers drop those silently so the tracker can't tell).
 */
export function checkSite(project: SiteRules, req: Request, url: string):
  { error: { status: number; msg: string } } | { excluded: boolean } {
  let pageOrigin: string, rawPath: string;
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
    pageOrigin = u.origin; rawPath = u.pathname;
  } catch { return { error: { status: 400, msg: "bad url" } }; }

  // The URL must match the origin the request really came from.
  const origin = requestOrigin(req);
  if (origin && origin !== pageOrigin) return { error: { status: 400, msg: "url doesn't match origin" } };
  // Allowed sites: null = open. Restricted projects need a known sender.
  if (project.allowed_origins && (!origin || !project.allowed_origins.includes(origin))) {
    return { error: { status: 403, msg: "site not allowed" } };
  }
  return { excluded: (project.excluded_paths ?? []).some((pat) => matchesPattern(pat, rawPath)) };
}

/** Per-project, per-minute volume budget shared by every public endpoint, so one leaked project code can't flood us. */
export const EVENTS_PER_MINUTE = 6000;
export async function takeBudget(key: string, cost: number): Promise<boolean | null> {
  const { data, error } = await db.rpc("hm_take_budget", { _key: key, _n: cost, _cap: EVENTS_PER_MINUTE });
  return error ? null : (data as boolean); // null = couldn't tell
}
