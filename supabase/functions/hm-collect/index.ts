// hm-collect: public ingest endpoint for the heatmap tracker (runs on other people's sites, so no JWT).
// Everything is validated here: the project must exist, the sending page must be on its allowed sites,
// excluded pages are dropped, volume is capped, and paths are redacted before anything is stored.
import { redactUrl } from "../_shared/redact.ts";
import { checkSite, clampInt, db, deviceOf, num, reply, takeBudget } from "../_shared/site.ts";

const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A time reported by a browser, trusted only if it's within a day of the server's clock. */
const clientTime = (v: unknown, now: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v - now) < 86_400_000 ? Math.round(v) : now);

/** Free text from a browser: control characters out, emails and long numbers masked, trimmed to `max`. */
const clean = (v: string, max: number) => v.replace(/[\u0000-\u001f]/g, " ").replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g, "•••").trim().slice(0, max) || null;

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

  // Usability-test context: only if the test belongs to this project and the participant really joined it.
  let testId: string | null = null, participant: string | null = null;
  if (typeof b.test === "string" && UUID.test(b.test) && typeof b.pid === "string" && b.pid) {
    const pid = b.pid.slice(0, 40);
    const { data: t } = await db.from("hm_tests").select("id").eq("id", b.test).eq("project_key", b.key).maybeSingle();
    if (t) {
      const { data: p } = await db.from("hm_participants").select("label").eq("test_id", b.test).eq("label", pid).maybeSingle();
      if (p) { testId = b.test; participant = pid; }
    }
  }

  const storedUrl = redactUrl(b.url).slice(0, 500); // ids / emails / tokens in the path never reach the database
  const device = deviceOf(num(b.vw));
  const sid = b.sid.slice(0, 64);
  const vw = clampInt(b.vw, 1, 100_000), vh = clampInt(b.vh, 1, 100_000);
  const dw = clampInt(b.dw, 1, 100_000), dh = clampInt(b.dh, 1, 1_000_000);

  const now = Date.now();
  const rows = [], views = [];
  for (const e of events) {
    if (e?.t === "view") {
      // Pages reached during a test (never recorded for ordinary visitors). Times come from the participant's browser.
      if (testId && participant) views.push({ project_key: b.key, test_id: testId, participant, session_id: sid, url: storedUrl, at: new Date(clientTime(e.at, now)).toISOString() });
      continue;
    }
    if (!["click", "move", "scroll"].includes(e?.t)) continue;
    const click = e.t === "click";
    rows.push({
      project_key: b.key, session_id: sid, url: storedUrl, device, type: e.t, test_id: testId, participant,
      x: clampInt(e.x, 0, 1_000_000), y: clampInt(e.y, 0, 1_000_000), vw, vh, dw, dh,
      depth: e.depth == null ? null : clampInt(e.depth, 0, 100),
      selector: e.sel ? String(e.sel).slice(0, 300) : null,
      interactive: click && (e.ia === 0 || e.ia === 1) ? e.ia === 1 : null,
      rage: click ? e.rg === 1 : null,
      clicked_at: click && testId ? new Date(clientTime(e.at, now)).toISOString() : null,
      component: click && typeof e.cn === "string" ? clean(e.cn, 60) : null,
      component_kind: click && typeof e.ck === "string" ? clean(e.ck, 30) : null,
      component_sel: click && typeof e.cs === "string" ? e.cs.slice(0, 300) : null,
      label: click && typeof e.lb === "string" ? e.lb.replace(/[\u0000-\u001f]/g, " ").replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g, "•••").trim().slice(0, 60) || null : null,
    });
  }
  if (rows.length) {
    const { error } = await db.from("hm_events").insert(rows);
    if (error) return reply(500, { error: "unavailable" });
  }
  if (views.length) {
    const { error } = await db.from("hm_pageviews").insert(views);
    if (error) return reply(500, { error: "unavailable" });
  }
  return reply(204);
});
