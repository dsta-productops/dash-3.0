// @ts-nocheck
// Turns what someone typed into the "New test" form into a test, or says which fields are wrong.
// The database enforces the same shapes (check constraints); this exists so people get friendly messages.
import type { NewTest } from "./api";

export type RawTest = { name: string; url: string; task: string; note: string; goal: string; goalComponent: string; expected: string };
export type TestErrors = { name?: string; url?: string; task?: string; note?: string; goal?: string; goalComponent?: string; expected?: string };

/** "/checkout/thanks" or a full address -> "/checkout/thanks" (no query or hash). "" if it isn't a path. */
export function toPath(v: string): string {
  let p = v.trim();
  if (/^https?:\/\//i.test(p)) { try { p = new URL(p).pathname; } catch { return ""; } }
  p = p.split(/[?#]/)[0];
  return p.startsWith("/") ? p : "";
}

/** The prototype address, or "" if it isn't one. Local dev servers almost never speak TLS, so https://localhost becomes http://. */
export function toPrototypeUrl(v: string): string {
  try {
    const u = new URL(v.trim());
    if (u.protocol === "https:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) u.protocol = "http:";
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (!/\./.test(u.hostname) && !/^(localhost|\[::1\])$/.test(u.hostname)) return ""; // "http://foo" is almost always a typo
    const out = u.toString();
    return out.length <= 500 ? out : "";
  } catch { return ""; }
}

export function validateTest(raw: RawTest): { errors: TestErrors } | { value: NewTest } {
  const name = raw.name.trim(), task = raw.task.trim(), note = raw.note.trim();
  const errors: TestErrors = {};
  if (!name) errors.name = "Give the test a name."; else if (name.length > 120) errors.name = "Keep the name under 120 characters.";
  const url = toPrototypeUrl(raw.url);
  if (!url) errors.url = "Enter the full address of your prototype, for example https://prototype.example.com.";
  if (!task) errors.task = "Tell participants what to do."; else if (task.length > 1000) errors.task = "Keep the task under 1000 characters.";
  if (note.length > 1000) errors.note = "Keep the note under 1000 characters.";

  const g = validateGoal(raw);
  if ("errors" in g) Object.assign(errors, g.errors);

  if (Object.keys(errors).length) return { errors };
  return { value: { name, prototype_url: url, task, note: note || null, ...("value" in g ? g.value : {}) } };
}

export type RawGoal = { goal: string; goalComponent: string; expected: string };

/** The "what counts as success" fields, shared by the New test form and the edit form. */
export function validateGoal(raw: RawGoal): { errors: TestErrors } | { value: Pick<NewTest, "goal_path" | "goal_component" | "expected_paths"> } {
  const errors: TestErrors = {};
  const goalRaw = raw.goal.trim();
  const goal = goalRaw ? toPath(goalRaw) : "";
  if (goalRaw && !goal) errors.goal = "Enter a page path starting with /, for example /checkout/thanks.";
  if (goal.length > 200) errors.goal = "Keep the success page under 200 characters.";

  const goalComponent = raw.goalComponent.trim().replace(/\s+/g, " ");
  if (goalComponent.length > 60) errors.goalComponent = "Keep the component name under 60 characters.";

  const lines = raw.expected.split("\n").map((l) => l.trim()).filter(Boolean);
  const expected = [...new Set(lines.map(toPath).filter(Boolean))];
  if (lines.some((l) => !toPath(l))) errors.expected = "Enter one page path per line, each starting with /.";
  else if (lines.length && !goal) errors.expected = "Add a success page first. An expected route needs a page to end on.";
  else if (expected.length > 20) errors.expected = "Use at most 20 pages.";
  else if (expected.some((p) => p.length > 200)) errors.expected = "Keep each path under 200 characters.";

  if (Object.keys(errors).length) return { errors };
  return { value: { goal_path: goal || null, goal_component: goalComponent || null, expected_paths: expected } };
}
