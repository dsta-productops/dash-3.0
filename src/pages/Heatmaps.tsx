// @ts-nocheck
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Code2, Loader2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { HeatmapView } from "@/components/Heatmaps/HeatmapView";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TestsTab } from "@/components/Heatmaps/TestsTab";
import { ConfirmDelete, EditGoalDialog, NewTestDialog, TestLinkDialog } from "@/components/Heatmaps/TestDialogs";
import { hmApi, type TestSummary } from "@/heatmap/api";

type HmProject = { key: string; name: string; project_id: string | null; allowed_origins: string[] | null; snapshots: boolean; created_at: string };

const COLLECT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/hm-collect`;
const snippetFor = (key: string) =>
  `<script src="${window.location.origin}/t.js" data-key="${key}" data-endpoint="${COLLECT_URL}" async></script>`;

/** One origin per line -> normalised, de-duplicated origins. Throws with the offending line if one isn't a valid http(s) site. */
function parseOrigins(text: string): string[] {
  const out = new Set<string>();
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    let u: URL;
    try { u = new URL(line); } catch { throw new Error(`"${line}" is not a valid address`); }
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`"${line}" must start with http:// or https://`);
    out.add(u.origin);
  }
  return [...out];
}

const Heatmaps: React.FC = () => {
  const { isUXSC } = useAuth();
  const [projects, setProjects] = useState<HmProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [tests, setTests] = useState<TestSummary[] | null>(null);
  const [newTestOpen, setNewTestOpen] = useState(false);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TestSummary | null>(null);
  const [editing, setEditing] = useState<TestSummary | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("hm_projects").select("key,name,project_id,allowed_origins,snapshots,created_at").order("created_at", { ascending: false });
    if (error) { toast.error("Couldn't load heatmap projects"); setLoading(false); return; }
    setProjects(data ?? []);
    setLoading(false);
    return data ?? [];
  }, []);
  useEffect(() => { load(); }, [load]);

  // The project and the tab live in the address (?project=&tab=), so Back, Refresh and copied links return to the same view.
  const selected = projects.some((p) => p.key === params.get("project")) ? params.get("project") : projects[0]?.key ?? "";
  const project = useMemo(() => projects.find((p) => p.key === selected), [projects, selected]);
  const tab = params.get("tab") === "tests" ? "tests" : "heatmaps";
  const update = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v === null ? p.delete(k) : p.set(k, v));
    setParams(p);
  };

  const loadTests = useCallback(async () => {
    if (!selected) { setTests([]); return; }
    try { setTests(await hmApi.tests(selected)); } catch { setTests([]); toast.error("Couldn't load the tests"); }
  }, [selected]);
  useEffect(() => { setTests(null); loadTests(); }, [loadTests]);

  if (loading) return <div className="flex justify-center p-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Heatmaps</h1>
          <p className="text-sm text-muted-foreground">See where visitors click, move and scroll on a website or prototype.</p>
        </div>
        {isUXSC && <Button onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" />{projects.length ? "New project" : "Create project"}</Button>}
      </div>

      {!projects.length ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
          {isUXSC ? "Create a project to get a tracking code for your site." : "No heatmap projects are shared with you yet."}
        </CardContent></Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="hm-project" className="text-sm">Project</Label>
            <Select value={selected} onValueChange={(key) => setParams({ project: key })}>
              <SelectTrigger id="hm-project" className="w-72"><SelectValue placeholder="Choose a project" /></SelectTrigger>
              <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
            {isUXSC && project && <Button variant="outline" onClick={() => setCodeOpen(true)}><Code2 className="mr-1 h-4 w-4" />Get tracking code</Button>}
            {project && (project.allowed_origins
              ? <Badge variant="secondary" className="gap-1"><ShieldCheck className="h-3 w-3" />{project.allowed_origins.length} allowed site{project.allowed_origins.length === 1 ? "" : "s"}</Badge>
              : <Badge variant="outline" className="gap-1 border-amber-500 text-amber-700"><ShieldAlert className="h-3 w-3" />Open: any site can send data</Badge>)}
          </div>
          {project && (
            <Tabs value={tab} onValueChange={(v) => update({ tab: v === "tests" ? "tests" : null })}>
              <TabsList aria-label="Section"><TabsTrigger value="heatmaps">Heatmaps</TabsTrigger><TabsTrigger value="tests">Tests</TabsTrigger></TabsList>
            </Tabs>
          )}
          {project && tab === "heatmaps" && (
            <HeatmapView key={project.key} projectKey={project.key} snapshotsEnabled={project.snapshots} tests={tests} isManager={isUXSC} onTestsChanged={loadTests} />
          )}
          {project && tab === "tests" && (
            <TestsTab tests={tests} isManager={isUXSC} onNewTest={() => setNewTestOpen(true)}
              onOpen={(t) => update({ tab: null, test: t.id, participant: null, page: null, device: null })}
              onDelete={setDeleting} onEdit={setEditing} />
          )}
        </>
      )}

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen}
        onCreated={(key) => { setCreateOpen(false); load().then(() => { setParams({ project: key }); setCodeOpen(true); }); }} />
      {project && <TrackingCodeDialog key={project.key} project={project} open={codeOpen} onOpenChange={setCodeOpen} onSaved={() => load()} />}
      {project && (
        <NewTestDialog open={newTestOpen} onOpenChange={setNewTestOpen} projectKey={project.key}
          onCreated={async (id, origin) => {
            // A restricted project must accept visits from the prototype it was just asked to test.
            if (project.allowed_origins && !project.allowed_origins.includes(origin)) {
              const { error } = await supabase.from("hm_projects").update({ allowed_origins: [...project.allowed_origins, origin] }).eq("key", project.key);
              if (error) toast.error(`Couldn't add ${origin} to the allowed sites. Add it in Get tracking code, or its visits will be ignored.`);
              else { toast.success(`Added ${origin} to the allowed sites`); load(); }
            }
            loadTests(); setLinkFor(id);
          }} />
      )}
      {project && <EditGoalDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} test={tests?.find((t) => t.id === editing?.id) ?? editing} projectKey={project.key} onSaved={loadTests} />}
      {project && <TestLinkDialog open={!!linkFor} onOpenChange={(o) => !o && setLinkFor(null)} testId={linkFor} projectKey={project.key} />}
      <ConfirmDelete open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description="This removes the test, its link, and everything recorded under it: participants, their page visits and their clicks. Ordinary visits to your site are kept. It can't be undone."
        confirmLabel="Delete test"
        onConfirm={async () => {
          try { await hmApi.deleteTest(deleting.id); toast.success("Test deleted"); }
          catch { toast.error("Couldn't delete the test"); return; }
          if (params.get("test") === deleting.id) update({ test: null, participant: null, page: null, device: null });
          loadTests();
        }} />
    </div>
  );
};

/** Event count + last event for the project (via hm_status); refreshes while the dialog is open. */
function useConnection(projectKey: string, active = true) {
  const [state, setState] = useState<{ count: number; last: string | null } | null>(null);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const tick = async () => {
      try {
        const st = await hmApi.status(projectKey);
        if (alive) setState({ count: st.events, last: st.lastEventAt });
      } catch { /* leave the last known state */ }
    };
    setState(null);
    tick();
    const id = setInterval(tick, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [projectKey, active]);
  return state;
}

function CreateProjectDialog({ open, onOpenChange, onCreated }) {
  const [name, setName] = useState("");
  const [dashProject, setDashProject] = useState("none");
  const [dashProjects, setDashProjects] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(""); setDashProject("none");
    supabase.from("projects").select("id,name").eq("is_archived", false).order("name").then(({ data }) => setDashProjects(data ?? []));
  }, [open]);

  const create = async () => {
    setBusy(true);
    const { data, error } = await supabase.from("hm_projects")
      .insert({ name: name.trim(), project_id: dashProject === "none" ? null : dashProject }).select("key").single();
    setBusy(false);
    if (error) return toast.error("Couldn't create the project");
    onCreated(data.key);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New heatmap project</DialogTitle>
          <DialogDescription>A project is one website or prototype.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hm-name">Name</Label>
            <Input id="hm-name" value={name} maxLength={100} placeholder="e.g. Marketing site" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hm-dash">Dash project (optional)</Label>
            <Select value={dashProject} onValueChange={setDashProject}>
              <SelectTrigger id="hm-dash"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not linked</SelectItem>
                {dashProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Members of the linked project can view these heatmaps.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!name.trim() || busy} onClick={create}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TrackingCodeDialog({ project, open, onOpenChange, onSaved }) {
  const conn = useConnection(project.key, open);
  const [sites, setSites] = useState((project.allowed_origins ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const snippet = snippetFor(project.key);

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); toast.success("Copied"); } catch { toast.error("Couldn't copy. Select the code and copy it manually."); }
  };

  const [snapBusy, setSnapBusy] = useState(false);
  const setSnapshots = async (on: boolean) => {
    setSnapBusy(true);
    const { error } = await supabase.from("hm_projects").update({ snapshots: on }).eq("key", project.key); // switching off also deletes saved copies (database trigger)
    setSnapBusy(false);
    if (error) return toast.error("Couldn't change page snapshots");
    toast.success(on ? "Page snapshots on" : "Page snapshots off. Saved copies were deleted.");
    onSaved();
  };

  const saveSites = async () => {
    let origins: string[];
    try { origins = parseOrigins(sites); } catch (e) { return toast.error(e.message); }
    setBusy(true);
    const { error } = await supabase.from("hm_projects").update({ allowed_origins: origins.length ? origins : null }).eq("key", project.key);
    setBusy(false);
    if (error) return toast.error("Couldn't save allowed sites");
    setSites(origins.join("\n"));
    toast.success(origins.length ? "Allowed sites saved" : "Project is open to any site");
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add tracking to your site</DialogTitle>
          <DialogDescription>Paste this just after the opening &lt;head&gt; tag on every page you want to measure.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-md border bg-muted p-3 text-xs">{snippet}</pre>
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={copy}>Copy code</Button>
            <span className="text-sm">
              {!conn ? null : conn.count === 0 ? <span className="text-muted-foreground">Waiting for the first visit…</span> : <Badge>Connected</Badge>}
            </span>
          </div>
          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="hm-sites">Allowed sites</Label>
            <Textarea id="hm-sites" rows={3} value={sites} placeholder={"https://prototype.example.com"} onChange={(e) => setSites(e.target.value)} />
            <p className="text-xs text-muted-foreground">One site per line. Leave empty to accept data from any site. Do this before you go live: once set, visits from anywhere else are ignored.</p>
            <Button size="sm" disabled={busy} onClick={saveSites}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save allowed sites</Button>
          </div>
          <div className="space-y-2 border-t pt-4">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="hm-snap">Page snapshots</Label>
              <Switch id="hm-snap" checked={project.snapshots} disabled={snapBusy} onCheckedChange={setSnapshots} />
            </div>
            <p className="text-xs text-muted-foreground">
              {project.snapshots
                ? "On. A copy of each page is saved so heatmaps still show it after your site changes or if it can't be embedded. The page's visible text is saved, with emails and long numbers masked. Scripts, form values and anything marked data-hm-ignore are left out. Turning this off deletes saved snapshots."
                : "Off. Heatmaps show the live page, which stays blank if the site doesn't allow being embedded. Turn on to save a copy of each page. This stores the page's visible text, with emails and long numbers masked."}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default Heatmaps;
