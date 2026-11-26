// hm-collect: public ingest endpoint for the heatmap tracker (runs on other people's sites, so no JWT).
// Everything is validated here: the project must exist, the sending page must be on its allowed sites,
// excluded pages are dropped, volume is capped, and paths are redacted before anything is stored.
import { redactUrl } from "../_shared/redact.ts";
import { checkSite, clampInt, db, deviceOf, num, reply, takeBudget } from "../_shared/site.ts";

const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;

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

  const site = checkSite(project, req, b.url);
  if ("error" in site) return reply(site.error.status, { error: site.error.msg });
  // Pages the owner marked never-record are dropped silently (the tracker can't tell the difference).
  if (site.excluded) return reply(204);

  const events = b.events.slice(0, MAX_EVENTS);
  const ok = await takeBudget(b.key, events.length);
  if (ok === null) return reply(500, { error: "unavailable" });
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
