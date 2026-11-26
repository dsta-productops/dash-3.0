// hm-snapshot: public endpoint for page snapshots (runs on other people's sites, so no JWT).
//   GET  ?key&url&vw        -> { want: boolean }   does this page + screen size need a (new) copy?
//   POST { key, url, vw, vh, html }  -> 204        store the copy (only if the project turned snapshots on)
// Same gate as hm-collect (project exists, allowed site, page not excluded) plus: personal-id addresses are never
// snapshotted, copies are capped at 2 MB, and a good copy can't be overwritten more than once an hour.
// The stored HTML is untrusted: the dashboard only ever shows it in a sandboxed iframe with scripts off.
import { redactUrl } from "../_shared/redact.ts";
import { checkSite, clampInt, db, deviceOf, reply, takeBudget } from "../_shared/site.ts";

const MAX_HTML = 2 * 1024 * 1024;
const MAX_BODY = MAX_HTML + 16 * 1024;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "GET" && req.method !== "POST") return reply(405, { error: "method not allowed" });
  const post = req.method === "POST";

  let b: any;
  if (post) {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { error: "too large" });
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply(413, { error: "too large" });
    try { b = JSON.parse(raw); } catch { return reply(400, { error: "bad request" }); }
  } else {
    b = Object.fromEntries(new URL(req.url).searchParams);
  }
  if (typeof b?.key !== "string" || typeof b.url !== "string") return reply(400, { error: "bad request" });

  const { data: project } = await db
    .from("hm_projects").select("allowed_origins, excluded_paths, snapshots").eq("key", b.key.slice(0, 64)).maybeSingle();
  if (!project) return reply(400, { error: "bad request" });

  const site = checkSite(project, req, b.url);
  if ("error" in site) return reply(site.error.status, { error: site.error.msg });

  // Not wanted: snapshots are off, the page is excluded, or its address held personal ids. The tracker can't tell which.
  const never = !project.snapshots || site.excluded || redactUrl(b.url) !== b.url;
  if (never) return post ? reply(204) : reply(200, { want: false });

  // Counts against the same per-minute budget as events; saving is much heavier than asking.
  const ok = await takeBudget(b.key, post ? 100 : 2);
  if (ok === null) return reply(500, { error: "unavailable" });
  if (!ok) return reply(429, { error: "too many requests" });

  // Number(): in the GET request the width arrives as a query-string value, which clampInt would read as 0.
  const vw = clampInt(Number(b.vw), 1, 100_000);
  const device = deviceOf(vw);
  const url = b.url.slice(0, 500);

  if (!post) {
    const { data, error } = await db.rpc("hm_snapshot_wanted", { _key: b.key, _url: url, _device: device });
    return error ? reply(500, { error: "unavailable" }) : reply(200, { want: data === true });
  }

  if (typeof b.html !== "string" || !b.html.length || b.html.length > MAX_HTML) return reply(400, { error: "bad snapshot" });
  const { error } = await db.rpc("hm_save_snapshot", {
    _key: b.key, _url: url, _device: device, _html: b.html, _vw: vw,
    _vh: b.vh == null ? null : clampInt(b.vh, 1, 100_000),
  });
  return error ? reply(500, { error: "unavailable" }) : reply(204);
});
