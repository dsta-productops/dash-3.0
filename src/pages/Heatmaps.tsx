// @ts-nocheck
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Code2, Loader2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type HmProject = { key: string; name: string; project_id: string | null; allowed_origins: string[] | null; created_at: string };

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
  const [selected, setSelected] = useState<string>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);

  const load = useCallback(async (select?: string) => {
    const { data, error } = await supabase.from("hm_projects").select("key,name,project_id,allowed_origins,created_at").order("created_at", { ascending: false });
    if (error) { toast.error("Couldn't load heatmap projects"); setLoading(false); return; }
    setProjects(data ?? []);
    setSelected((cur) => select ?? (data?.some((p) => p.key === cur) ? cur : data?.[0]?.key ?? ""));
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const project = useMemo(() => projects.find((p) => p.key === selected), [projects, selected]);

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
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger id="hm-project" className="w-72"><SelectValue placeholder="Choose a project" /></SelectTrigger>
              <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
            {isUXSC && project && <Button variant="outline" onClick={() => setCodeOpen(true)}><Code2 className="mr-1 h-4 w-4" />Get tracking code</Button>}
            {project && (project.allowed_origins
              ? <Badge variant="secondary" className="gap-1"><ShieldCheck className="h-3 w-3" />{project.allowed_origins.length} allowed site{project.allowed_origins.length === 1 ? "" : "s"}</Badge>
              : <Badge variant="outline" className="gap-1 border-amber-500 text-amber-700"><ShieldAlert className="h-3 w-3" />Open: any site can send data</Badge>)}
          </div>
          {project && <ConnectionCard project={project} />}
        </>
      )}

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={(key) => { setCreateOpen(false); load(key).then(() => setCodeOpen(true)); }} />
      {project && <TrackingCodeDialog key={project.key} project={project} open={codeOpen} onOpenChange={setCodeOpen} onSaved={() => load(project.key)} />}
    </div>
  );
};

/** Event count + last event for the selected project; refreshes while the page is open. */
function useConnection(projectKey: string) {
  const [state, setState] = useState<{ count: number; last: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const [{ count }, { data }] = await Promise.all([
        supabase.from("hm_events").select("id", { count: "exact", head: true }).eq("project_key", projectKey),
        supabase.from("hm_events").select("ts").eq("project_key", projectKey).order("ts", { ascending: false }).limit(1),
      ]);
      if (alive) setState({ count: count ?? 0, last: data?.[0]?.ts ?? null });
    };
    setState(null);
    tick();
    const id = setInterval(tick, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [projectKey]);
  return state;
}

function ConnectionCard({ project }: { project: HmProject }) {
  const conn = useConnection(project.key);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Data collection</CardTitle>
        <CardDescription>Heatmap views for this project arrive in the next step.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        {!conn ? <Loader2 className="h-4 w-4 animate-spin" /> : conn.count === 0
          ? <span className="text-muted-foreground">Waiting for the first visit…</span>
          : <span><Badge className="mr-2">Connected</Badge>{conn.count.toLocaleString()} events recorded, latest {new Date(conn.last!).toLocaleString()}.</span>}
      </CardContent>
    </Card>
  );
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
  const conn = useConnection(project.key);
  const [sites, setSites] = useState((project.allowed_origins ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const snippet = snippetFor(project.key);

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); toast.success("Copied"); } catch { toast.error("Couldn't copy. Select the code and copy it manually."); }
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
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default Heatmaps;
