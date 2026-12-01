// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { hmApi, pickLink, type TestSummary } from "@/heatmap/api";
import { validateGoal, validateTest, type TestErrors } from "@/heatmap/testForm";

export const testLink = (id: string) => `${window.location.origin}/t/${id}`;

const COMPONENT_HELP = "Success when the participant clicks a button or link with this name (its data-hm-label or aria-label in your prototype). Reaching the success page also counts, if you set one. You can also create the test first, then use Edit success → Pick on the prototype to click the button instead of typing its name.";

/** Component names this project has recorded, for suggestions. Empty until someone has clicked something that has a name. */
function useComponentNames(projectKey: string, open: boolean) {
  const [names, setNames] = useState<{ name: string; kind: string; clicks: number }[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    hmApi.projectComponents(projectKey).then((r) => live && setNames(r)).catch(() => live && setNames([]));
    return () => { live = false; };
  }, [open, projectKey]);
  return names;
}

/** A text box that suggests recorded component names but accepts anything typed. */
function ComponentInput({ id, value, onChange, names, invalid }) {
  return (
    <>
      <Input id={id} value={value} onChange={onChange} list={`${id}-list`} placeholder="Place order" autoComplete="off" aria-invalid={invalid} />
      <datalist id={`${id}-list`}>{names.map((c) => <option key={c.name} value={c.name}>{`${c.kind}, ${c.clicks} click${c.clicks === 1 ? "" : "s"}`}</option>)}</datalist>
    </>
  );
}

const EMPTY = { name: "", url: "", task: "", note: "", goal: "", goalComponent: "", expected: "" };

/** Creates a test. onCreated gets the new id and the prototype's origin (so a restricted project can accept its visits). */
export function NewTestDialog({ open, onOpenChange, projectKey, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<TestErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const names = useComponentNames(projectKey, open);
  useEffect(() => { if (open) { setForm(EMPTY); setErrors({}); setFailed(false); } }, [open]);

  const set = (k: keyof typeof EMPTY) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((cur) => ({ ...cur, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    const r = validateTest(form);
    if ("errors" in r) return setErrors(r.errors);
    setBusy(true); setFailed(false);
    try {
      const id = await hmApi.createTest(projectKey, r.value);
      onOpenChange(false);
      onCreated(id, new URL(r.value.prototype_url).origin);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }

  const field = (k: keyof TestErrors, label: string, control, help?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`hm-t-${k}`}>{label}</Label>
      {control}
      {help && !errors[k] && <p className="text-xs text-muted-foreground">{help}</p>}
      {errors[k] && <p role="alert" className="text-xs text-red-700">{errors[k]}</p>}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>New test</DialogTitle>
            <DialogDescription>Participants get a link, read the task, agree to be recorded, then open your prototype.</DialogDescription>
          </DialogHeader>
          {field("name", "Test name", <Input id="hm-t-name" value={form.name} onChange={set("name")} placeholder="Checkout flow, round 2" aria-invalid={!!errors.name} />)}
          {field("url", "Prototype link", <Input id="hm-t-url" value={form.url} onChange={set("url")} placeholder="https://prototype.example.com" aria-invalid={!!errors.url} />, "The page participants should land on. It must have your tracking code installed.")}
          {field("task", "Task for participants", <Textarea id="hm-t-task" rows={3} value={form.task} onChange={set("task")} placeholder="Find a pair of running shoes and add them to your basket." aria-invalid={!!errors.task} />)}
          {field("goal", "Success page (optional)", <Input id="hm-t-goal" value={form.goal} onChange={set("goal")} placeholder="/checkout/thanks" aria-invalid={!!errors.goal} />, "The page path that means the task worked. * is a wildcard. Without a success page or component, success is only whether the participant presses \"I'm done\".")}
          {field("goalComponent", "Success component (optional)", <ComponentInput id="hm-t-goalComponent" value={form.goalComponent} onChange={set("goalComponent")} names={names} invalid={!!errors.goalComponent} />, COMPONENT_HELP)}
          {field("expected", "Expected route (optional)", <Textarea id="hm-t-expected" rows={3} value={form.expected} onChange={set("expected")} placeholder={"/products\n/cart"} aria-invalid={!!errors.expected} />, "One page path per line. Reaching the success page while only visiting these pages is a direct success; going through others is indirect.")}
          {field("note", "Note to participants (optional)", <Textarea id="hm-t-note" rows={2} value={form.note} onChange={set("note")} placeholder="This is an early prototype, so some links won't work." aria-invalid={!!errors.note} />)}
          {failed && <Alert variant="destructive"><AlertTitle>Couldn't create the test</AlertTitle><AlertDescription>Check your connection and try again.</AlertDescription></Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Create test</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Change what counts as success on an existing test. The test, its link and its recordings stay; results are re-scored. */
export function EditGoalDialog({ open, onOpenChange, test, projectKey, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; test: TestSummary | null; projectKey: string; onSaved: () => void }) {
  const [form, setForm] = useState({ goal: "", goalComponent: "", expected: "" });
  const [errors, setErrors] = useState<TestErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [clearPick, setClearPick] = useState(false);
  const [pick, setPick] = useState<{ link: string } | null>(null); // a pick link is out and we're waiting for the click
  const [pickBusy, setPickBusy] = useState(false);
  const names = useComponentNames(projectKey, open);
  const pickedLabel = !clearPick && test?.goalPick ? test.goalPick : null;
  useEffect(() => {
    if (open && test) { setForm({ goal: test.goal ?? "", goalComponent: test.goalComponent ?? "", expected: (test.expected ?? []).join("\n") }); setErrors({}); setFailed(false); setClearPick(false); }
  }, [open, test?.id, test?.goal, test?.goalComponent, test?.goalPick?.label]);
  useEffect(() => { if (!open) setPick(null); }, [open]);

  // Wait for the owner to click the target on the prototype: the test's target changes when they do.
  useEffect(() => {
    if (!pick || !test) return;
    const before = JSON.stringify([test.goalComponent, test.goalPick]);
    let live = true;
    const id = setInterval(async () => {
      try {
        const now = (await hmApi.tests(projectKey)).find((t) => t.id === test.id);
        if (live && now && JSON.stringify([now.goalComponent, now.goalPick]) !== before) { setPick(null); toast.success("Target set"); onSaved(); }
      } catch { /* keep waiting */ }
    }, 2500);
    const stop = setTimeout(() => live && setPick(null), 15 * 60 * 1000); // the link expires after 15 minutes
    return () => { live = false; clearInterval(id); clearTimeout(stop); };
  }, [pick, test, projectKey]);

  async function startPick() {
    setPickBusy(true);
    try { setPick({ link: pickLink(test.url, test.id, await hmApi.startPick(test.id)) }); }
    catch { toast.error("Couldn't start picking. Only managers can set a test's target."); }
    finally { setPickBusy(false); }
  }
  const set = (k: keyof typeof form) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((cur) => ({ ...cur, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    const r = validateGoal(form);
    if ("errors" in r) return setErrors(r.errors);
    setBusy(true); setFailed(false);
    try { await hmApi.setTestGoal(test.id, r.value, clearPick || !!r.value.goal_component); onOpenChange(false); toast.success("Success criteria updated"); onSaved(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }

  const field = (k: keyof TestErrors, label: string, control, help?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`hm-e-${k}`}>{label}</Label>
      {control}
      {help && !errors[k] && <p className="text-xs text-muted-foreground">{help}</p>}
      {errors[k] && <p role="alert" className="text-xs text-red-700">{errors[k]}</p>}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Edit success for "{test?.name}"</DialogTitle>
            <DialogDescription>The link and everything recorded stay as they are. Results are worked out again with the new rules, so numbers for people who already took the test can change.</DialogDescription>
          </DialogHeader>
          {field("goal", "Success page (optional)", <Input id="hm-e-goal" value={form.goal} onChange={set("goal")} placeholder="/checkout/thanks" aria-invalid={!!errors.goal} />, "The page path that means the task worked. * is a wildcard.")}
          {field("goalComponent", "Success component (optional)", <ComponentInput id="hm-e-goalComponent" value={form.goalComponent} onChange={set("goalComponent")} names={names} invalid={!!errors.goalComponent} />, COMPONENT_HELP)}
          <div className="space-y-2 rounded-md border p-3">
            <div className="text-sm font-medium">Or pick it on the prototype</div>
            {pickedLabel && (
              <p className="text-sm">Picked: <strong>“{pickedLabel.label}”</strong> on <span className="font-mono">{pickedLabel.page}</span>{" "}
                <button type="button" className="underline" onClick={() => setClearPick(true)}>Clear</button></p>
            )}
            {!pick ? (
              <>
                <p className="text-xs text-muted-foreground">Open your prototype, go to the page with the button, and click it. No need to edit the prototype. A name typed above takes priority.</p>
                <Button type="button" variant="outline" size="sm" onClick={startPick} disabled={pickBusy}>{pickBusy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Pick on the prototype</Button>
              </>
            ) : (
              <div role="status" className="space-y-2 text-sm">
                <p><Loader2 className="mr-1 inline h-4 w-4 animate-spin" />Waiting for you to pick a target… The link works for 15 minutes.</p>
                <a href={pick.link} target="_blank" rel="noreferrer" className="inline-block rounded-md border px-3 py-1.5 font-medium hover:bg-muted">Open the prototype</a>
                <p className="text-xs text-muted-foreground">The prototype needs the tracking code installed. A banner appears on the page; press "Pick a target".</p>
              </div>
            )}
          </div>
          {field("expected", "Expected route (optional)", <Textarea id="hm-e-expected" rows={3} value={form.expected} onChange={set("expected")} placeholder={"/products\n/cart"} aria-invalid={!!errors.expected} />, "One page path per line. Needs a success page.")}
          {failed && <Alert variant="destructive"><AlertTitle>Couldn't save</AlertTitle><AlertDescription>Check your connection and try again. Only managers can change a test.</AlertDescription></Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "Your test is ready": the link to send, and whether the project is receiving data yet. */
export function TestLinkDialog({ open, onOpenChange, testId, projectKey }) {
  const [copied, setCopied] = useState(false);
  const [tracked, setTracked] = useState<boolean | null>(null);
  const link = testId ? testLink(testId) : "";

  useEffect(() => {
    if (!open) return;
    setTracked(null); setCopied(false);
    hmApi.status(projectKey).then((s) => setTracked(s.events > 0)).catch(() => setTracked(null));
  }, [open, projectKey]);

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { toast.error("Couldn't copy. Select the link and copy it manually."); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your test is ready</DialogTitle>
          <DialogDescription>
            Send this link to your participants. Add <code>?p=P1</code> to label someone in advance, or they'll be numbered P1, P2, and so on.
            Use codes rather than real names: labels appear in your results.
          </DialogDescription>
        </DialogHeader>
        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-md border bg-muted p-3 text-xs">{link}</pre>
        {tracked === false && (
          <Alert><AlertTitle>Tracking code not detected yet</AlertTitle>
            <AlertDescription>Nothing has been recorded for this project. Install the tracking code on your prototype first (Get tracking code), or participants' clicks won't be captured.</AlertDescription></Alert>
        )}
        {tracked === true && (
          <Alert><Check className="h-4 w-4" /><AlertTitle>Tracking is connected</AlertTitle><AlertDescription>This project is already recording visits.</AlertDescription></Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={copy} aria-live="polite">{copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}{copied ? "Copied" : "Copy link"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Confirm before deleting something that takes recordings with it. */
export function ConfirmDelete({ open, onOpenChange, title, description, confirmLabel, onConfirm }) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="bg-red-600 hover:bg-red-700"
            onClick={async (e) => { e.preventDefault(); setBusy(true); try { await onConfirm(); onOpenChange(false); } finally { setBusy(false); } }}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
