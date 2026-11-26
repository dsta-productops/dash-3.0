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
import { hmApi } from "@/heatmap/api";
import { validateTest, type TestErrors } from "@/heatmap/testForm";

export const testLink = (id: string) => `${window.location.origin}/t/${id}`;

const EMPTY = { name: "", url: "", task: "", note: "", goal: "", expected: "" };

/** Creates a test. onCreated gets the new id and the prototype's origin (so a restricted project can accept its visits). */
export function NewTestDialog({ open, onOpenChange, projectKey, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<TestErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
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
          {field("goal", "Success page (optional)", <Input id="hm-t-goal" value={form.goal} onChange={set("goal")} placeholder="/checkout/thanks" aria-invalid={!!errors.goal} />, "The page path that means the task worked. * is a wildcard. Without it, success is only whether the participant presses \"I'm done\".")}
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
