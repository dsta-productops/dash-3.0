// @ts-nocheck
// Read side of the heatmap feature: thin typed wrappers over the hm_* Postgres functions
// (which check access themselves and do the aggregation).
import { supabase } from "@/integrations/supabase/client";

export type Device = "desktop" | "tablet" | "mobile";
export const DEVICES: Device[] = ["desktop", "tablet", "mobile"];

export type TaskResult = "direct" | "indirect" | "failed" | "incomplete";
export type TestSummary = {
  id: string; name: string; url: string; task: string; createdAt: string;
  goal: string | null; // success page, if the test defines one
  goalComponent: string | null; // success component (by name), if the test defines one
  expected: string[]; // expected route
  goalPick: { label: string | null; page: string } | null; // an element picked on the prototype (matched by position on that page)
  participants: number; done: number; gaveUp: number;
  succeeded: number; // reached the success page (or, without one, pressed "I'm done")
  attempted: number; // participants who have either succeeded or failed
  medianMs: number | null; // median time of those who succeeded
};
export type TestResults = {
  goal: string | null;
  goalComponent: string | null;
  expected: string[];
  participants: { label: string; outcome: "done" | "gave_up" | null; result: TaskResult | null; timeMs: number | null; pages: number }[];
  summary: { attempted: number; succeeded: number; direct: number; indirect: number; failed: number; medianMs: number | null };
  pages: { path: string; visitors: number; medianMs: number | null }[];
};
export type ComponentUse = { page: string; name: string | null; kind: string; selector: string | null; clicks: number; participants: number };
export type TestComponents = { participants: number; components: ComponentUse[] }; // participants = how many clicked any component
export type Participant = { label: string; outcome: "done" | "gave_up" | null; consentedAt: string; finishedAt: string | null };
export type PublicTest = { id: string; name: string; task: string; note: string | null };
/** Limits the heatmap to one usability test, or one participant of it. */
export type Filters = { test?: string; participant?: string };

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
  pages: async (key: string, f: Filters = {}): Promise<PageRow[]> =>
    (await rpc<PageRow[]>("hm_pages", { _key: key, _test: f.test ?? null, _participant: f.participant ?? null }))
      .map((r) => ({ ...r, sessions: Number(r.sessions), clicks: Number(r.clicks) })),
  /** The saved copy of a page, or null if there isn't one. */
  snapshot: (key: string, url: string, device: Device) => rpc<Snapshot | null>("hm_snapshot", { _key: key, _url: url, _device: device }),
  heatmap: (key: string, url: string, device: Device, f: Filters = {}) =>
    rpc<HeatmapData>("hm_heatmap", { _key: key, _url: url, _device: device, _type: "click", _test: f.test ?? null, _participant: f.participant ?? null }),

  // usability tests
  tests: (key: string) => rpc<TestSummary[]>("hm_tests", { _key: key }),
  testResults: (testId: string) => rpc<TestResults>("hm_test_results", { _test: testId }),
  /** Components (buttons, links, fields...) participants clicked, per page. Limited to one participant if given. */
  testComponents: (testId: string, participant?: string) => rpc<TestComponents>("hm_test_components", { _test: testId, _participant: participant ?? null }),
  participants: (testId: string) => rpc<Participant[]>("hm_test_participants", { _test: testId }),
  deleteParticipant: (testId: string, label: string) => rpc<boolean>("hm_delete_participant", { _test: testId, _label: label }),
  /** Managers only (row-level security). Deleting a test also deletes its participants, page visits and recorded clicks. */
  createTest: async (key: string, t: NewTest): Promise<string> => {
    const { data, error } = await supabase.from("hm_tests")
      .insert({ project_key: key, name: t.name, prototype_url: t.prototype_url, task: t.task, note: t.note, goal_path: t.goal_path, goal_component: t.goal_component, expected_paths: t.expected_paths })
      .select("id").single();
    if (error) throw new Error(error.message);
    return data.id;
  },
  /** Managers only. Changes what counts as success; the test, its link and recordings stay, and everyone is re-scored. */
  setTestGoal: (testId: string, g: Pick<NewTest, "goal_path" | "goal_component" | "expected_paths">, clearPick = false) =>
    rpc<boolean>("hm_set_test_goal", { _test: testId, _goal_path: g.goal_path, _goal_component: g.goal_component, _expected: g.expected_paths, _clear_pick: clearPick }),
  /** Managers only: a 15-minute token for a pick link (open the prototype with it, then click the target there). */
  startPick: (testId: string) => rpc<string>("hm_start_pick", { _test: testId }),
  /** Component names recorded in this project, most clicked first (suggestions for a test's success component). */
  projectComponents: (key: string) => rpc<{ name: string; kind: string; clicks: number }[]>("hm_project_components", { _key: key }),
  deleteTest: async (testId: string) => {
    const { error } = await supabase.from("hm_tests").delete().eq("id", testId);
    if (error) throw new Error(error.message);
  },
};
export type NewTest = { name: string; prototype_url: string; task: string; note: string | null; goal_path: string | null; goal_component: string | null; expected_paths: string[] };

// ---- the participant's side: no sign-in, so these call the public hm-test function directly ----
export class HttpError extends Error {
  constructor(public status: number) { super(`Request failed (${status})`); }
}
const TEST_FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/hm-test`;
export const hmTestApi = {
  info: async (id: string): Promise<PublicTest> => {
    const r = await fetch(`${TEST_FN}?id=${encodeURIComponent(id)}`);
    if (!r.ok) throw new HttpError(r.status);
    return r.json();
  },
  /** Consent given: registers the participant and returns the prototype address, tagged for the tracker. */
  join: async (id: string, label?: string): Promise<{ pid: string; url: string }> => {
    // text/plain keeps this a "simple" request (no CORS preflight); the function parses it as JSON.
    const r = await fetch(TEST_FN, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ action: "join", id, label }) });
    if (!r.ok) throw new HttpError(r.status);
    return r.json();
  },
};

export function formatDuration(ms: number | null | undefined) {
  if (ms == null) return "–";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** The prototype's address with the pick parameters the tracker reads (it removes them from the address again). */
export function pickLink(prototypeUrl: string, testId: string, token: string) {
  const u = new URL(prototypeUrl);
  u.searchParams.set("hm_pick", token);
  u.searchParams.set("hm_pt", testId);
  return u.toString();
}
