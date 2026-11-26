// hm-collect: public ingest endpoint for the heatmap tracker (runs on other people's sites, so no JWT).
// Everything is validated here: the project must exist, the sending page must be on its allowed sites,
// excluded pages are dropped, volume is capped, and paths are redacted before anything is stored.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { matchesPattern, redactUrl } from "../_shared/redact.ts";

const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;
const EVENTS_PER_MINUTE = 6000; // per project

// The tracker runs on any origin; the per-project allowed-sites list is the real gate, not CORS.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const reply = (status: number, body?: Record<string, unknown>) =>
  new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: body ? { ...cors, "content-type": "application/json" } : cors,
  });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const num = (v: unknown) => (Number.isFinite(v) ? Math.round(v as number) : 0);
const clampInt = (v: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, num(v)));
const deviceOf = (vw: number) => (vw < 768 ? "mobile" : vw < 1100 ? "tablet" : "desktop");

/** The page that sent the request: Origin header, else the Referer's origin. */
function requestOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (o && o !== "null") return o;
  const r = req.headers.get("referer");
  if (r) { try { return new URL(r).origin; } catch { /* ignore */ } }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "POST") return reply(405, { error: "method not allowed" });

  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413, { error: "too large" });
  let b: any;
  try { b = JSON.parse(raw); } catch { return reply(400, { error: "bad request" }); }
  if (typeof b?.key !== "string" || typeof b.sid !== "string" || typeof b.url !== "string" || !Array.isArray(b.events)) {
    return reply(400, { error: "bad request" });
  }

  const { data: project } = await db
    .from("hm_projects").select("allowed_origins, excluded_paths").eq("key", b.key.slice(0, 64)).maybeSingle();
  if (!project) return reply(400, { error: "bad request" });

  // The URL must be http(s), and match the origin the request really came from.
  let pageOrigin: string, rawPath: string;
  try {
    const u = new URL(b.url);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
    pageOrigin = u.origin; rawPath = u.pathname;
  } catch { return reply(400, { error: "bad url" }); }
  const origin = requestOrigin(req);
  if (origin && origin !== pageOrigin) return reply(400, { error: "url doesn't match origin" });

  // Allowed sites: null = open. Restricted projects need a known sender.
  if (project.allowed_origins && (!origin || !project.allowed_origins.includes(origin))) {
    return reply(403, { error: "site not allowed" });
  }

  // Pages the owner marked never-record are dropped silently (the tracker can't tell the difference).
  if ((project.excluded_paths ?? []).some((pat: string) => matchesPattern(pat, rawPath))) return reply(204);

  const events = b.events.slice(0, MAX_EVENTS);
  const { data: ok, error: budgetErr } = await db.rpc("hm_take_budget", { _key: b.key, _n: events.length, _cap: EVENTS_PER_MINUTE });
  if (budgetErr) return reply(500, { error: "unavailable" });
  if (!ok) return reply(429, { error: "too many events" });

  const storedUrl = redactUrl(b.url).slice(0, 500); // ids / emails / tokens in the path never reach the database
  const device = deviceOf(num(b.vw));
  const sid = b.sid.slice(0, 64);
  const vw = clampInt(b.vw, 1, 100_000), vh = clampInt(b.vh, 1, 100_000);
  const dw = clampInt(b.dw, 1, 100_000), dh = clampInt(b.dh, 1, 1_000_000);

  const rows = [];
  for (const e of events) {
    if (!["click", "move", "scroll"].includes(e?.t)) continue;
    const click = e.t === "click";
    rows.push({
      project_key: b.key, session_id: sid, url: storedUrl, device, type: e.t,
      x: clampInt(e.x, 0, 1_000_000), y: clampInt(e.y, 0, 1_000_000), vw, vh, dw, dh,
      depth: e.depth == null ? null : clampInt(e.depth, 0, 100),
      selector: e.sel ? String(e.sel).slice(0, 300) : null,
      interactive: click && (e.ia === 0 || e.ia === 1) ? e.ia === 1 : null,
      rage: click ? e.rg === 1 : null,
      label: click && typeof e.lb === "string" ? e.lb.replace(/[\u0000-\u001f]/g, " ").replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g, "•••").trim().slice(0, 60) || null : null,
    });
  }
  if (rows.length) {
    const { error } = await db.from("hm_events").insert(rows);
    if (error) return reply(500, { error: "unavailable" });
  }
  return reply(204);
});
