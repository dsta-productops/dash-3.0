// hm-test: the participant's side of a usability test (runs on other people's sites and for people who never sign in,
// so no JWT). The test id is an unguessable UUID, it is the participant link.
//   GET  ?id=<test id>                                        -> { id, name, task, note }   (what the consent page and task bar show)
//   POST { action: "join", id, label? }                       -> { pid, url }   consent given: registers the participant and
//                                                                 returns the prototype address, tagged for the tracker
//   POST { action: "complete", id, pid, outcome, at? }        -> 204   "I'm done" / "I can't do this" ("done" | "gave_up")
//   POST { action: "pick", id, token, name?, selector?, page?, label? } -> 204   the test owner picked the success target on the
//                                                                 prototype (token comes from a manager's pick link; 15 min, one use)
// Never returns the project key. Counts against the project's per-minute budget; a test holds at most 1000 participants.
import { clampInt, db, reply, takeBudget } from "../_shared/site.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 4 * 1024;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "GET" && req.method !== "POST") return reply(405, { error: "method not allowed" });
  const post = req.method === "POST";

  let b: any;
  if (post) {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply(413, { error: "too large" });
    try { b = JSON.parse(raw); } catch { return reply(400, { error: "bad request" }); }
  } else {
    b = Object.fromEntries(new URL(req.url).searchParams);
  }
  if (typeof b?.id !== "string" || !UUID.test(b.id)) return reply(404, { error: "not found" });
  const action = post ? b.action : "info";
  if (!["info", "join", "complete", "pick"].includes(action)) return reply(400, { error: "bad request" });

  const { data: test } = await db
    .from("hm_tests").select("id, project_key, name, task, note, prototype_url").eq("id", b.id).maybeSingle();
  if (!test) return reply(404, { error: "not found" });

  const ok = await takeBudget(test.project_key, action === "join" ? 50 : action === "complete" || action === "pick" ? 10 : 2);
  if (ok === null) return reply(500, { error: "unavailable" });
  if (!ok) return reply(429, { error: "too many requests" });

  if (action === "pick") {
    const s = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\p{Cc}/gu, " ").trim().slice(0, max) : null);
    if (typeof b.token !== "string" || b.token.length < 16 || b.token.length > 100) return reply(400, { error: "bad request" });
    const { data: saved, error } = await db.rpc("hm_finish_pick", {
      _test: test.id, _token: b.token, _name: s(b.name, 60), _selector: s(b.selector, 300), _page: s(b.page, 200), _label: s(b.label, 60),
    });
    if (error) return reply(500, { error: "unavailable" });
    return saved ? reply(204) : reply(409, { error: "this pick link has expired or was already used" });
  }

  if (action === "info") return reply(200, { id: test.id, name: test.name, task: test.task, note: test.note });

  if (action === "join") {
    const { data: pid, error } = await db.rpc("hm_join_test", { _test: test.id, _label: typeof b.label === "string" ? b.label.slice(0, 100) : null });
    if (error) return error.code === "54000" ? reply(409, { error: "this test is full" }) : reply(500, { error: "unavailable" });
    // The tracker on the prototype reads these two parameters, remembers them for the tab, then removes them from the address.
    const u = new URL(test.prototype_url);
    u.searchParams.set("hm_t", test.id);
    u.searchParams.set("hm_p", pid);
    return reply(200, { pid, url: u.toString() });
  }

  // complete
  if (!["done", "gave_up"].includes(b.outcome) || typeof b.pid !== "string" || !b.pid) return reply(400, { error: "bad request" });
  const at = typeof b.at === "number" && Number.isFinite(b.at) ? Math.round(b.at) : null;
  const { error } = await db.rpc("hm_complete_test", { _test: test.id, _pid: b.pid.slice(0, 40), _outcome: b.outcome, _at: at });
  return error ? reply(500, { error: "unavailable" }) : reply(204);
});
