// @ts-nocheck
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEVICES, hmApi, type Device, type HeatmapData, type PageRow, type Participant, type Snapshot, type TestSummary } from "@/heatmap/api";
import { HeatmapStage } from "./HeatmapStage";
import { ComponentsCard } from "./ComponentsCard";
import { ResultsCard } from "./ResultsCard";
import { ConfirmDelete } from "./TestDialogs";

const pathOf = (url: string) => { try { return new URL(url).pathname || "/"; } catch { return url; } };
const hostOf = (url: string) => { try { return new URL(url).host; } catch { return ""; } };
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const ALL = "__all__"; // Radix Select items can't have an empty value
const OUTCOME = { done: "said finished", gave_up: "gave up" };

type Props = {
  projectKey: string;
  snapshotsEnabled: boolean;
  tests: TestSummary[] | null; // null while loading
  isManager: boolean;
  onTestsChanged: () => void;
};

/**
 * Click heatmap for one project, optionally limited to one usability test (and one participant of it).
 * What's selected lives in the address (?test=&participant=&page=&device=), so Back, Refresh and copied links return to the same view.
 */
export function HeatmapView({ projectKey, snapshotsEnabled, tests, isManager, onTestsChanged }: Props) {
  const [params, setParams] = useSearchParams();
  const update = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v === null ? p.delete(k) : p.set(k, v));
    setParams(p);
  };
  const [pages, setPages] = useState<PageRow[] | null>(null);
  const [pagesError, setPagesError] = useState(false);
  const [data, setData] = useState<HeatmapData | null>(null);
  const [dataError, setDataError] = useState(false);
  const [snap, setSnap] = useState<Snapshot | null | undefined>(undefined); // undefined = loading
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [confirmParticipant, setConfirmParticipant] = useState(false);
  const [nonce, setNonce] = useState(0);

  const ready = tests !== null;
  const testParam = params.get("test") ?? "";
  const testId = tests?.some((t) => t.id === testParam) ? testParam : "";
  const test = tests?.find((t) => t.id === testId);
  const participant = testId ? (params.get("participant") ?? "") : "";
  const filters = useMemo(() => ({ test: testId || undefined, participant: participant || undefined }), [testId, participant]);

  const loadPages = useCallback(async () => {
    try { setPages(await hmApi.pages(projectKey, filters)); setPagesError(false); } catch { setPagesError(true); }
  }, [projectKey, filters]);
  useEffect(() => { if (ready) { setPages(null); loadPages(); } }, [ready, loadPages]);
  // While nothing has arrived yet, keep looking so the first visit shows up by itself.
  useEffect(() => {
    if (pages?.length !== 0) return;
    const id = setInterval(loadPages, 5000);
    return () => clearInterval(id);
  }, [pages, loadPages]);

  // The people who took the selected test.
  useEffect(() => {
    if (!testId) { setParticipants([]); return; }
    let live = true;
    hmApi.participants(testId).then((rows) => live && setParticipants(rows)).catch(() => live && setParticipants([]));
    return () => { live = false; };
  }, [testId, nonce]);

  // Distinct pages, busiest first; and, for the chosen page, which devices have data.
  const pageList = useMemo(() => {
    const totals = new Map<string, number>();
    for (const r of pages ?? []) totals.set(r.url, (totals.get(r.url) ?? 0) + r.sessions);
    return [...totals].sort((a, b) => b[1] - a[1]).map(([url]) => url);
  }, [pages]);
  const url = pageList.includes(params.get("page")) ? params.get("page") : pageList[0];
  const byDevice = useMemo(() => {
    const m = new Map<Device, PageRow>();
    for (const r of pages ?? []) if (r.url === url) m.set(r.device, r);
    return m;
  }, [pages, url]);
  const device: Device | undefined = byDevice.has(params.get("device") as Device)
    ? (params.get("device") as Device)
    : [...byDevice.values()].sort((a, b) => b.sessions - a.sessions)[0]?.device;

  // Heatmap for the current selection. A newer selection wins over a slower, older response.
  const latest = useRef(0);
  useEffect(() => {
    if (!url || !device) { setData(null); return; }
    const id = ++latest.current;
    setData(null); setDataError(false);
    hmApi.heatmap(projectKey, url, device, filters)
      .then((d) => { if (id === latest.current) setData(d); })
      .catch(() => { if (id === latest.current) setDataError(true); });
  }, [projectKey, url, device, filters, nonce]);

  // The saved copy of this page + device, if the project keeps snapshots (they belong to the page, not to a test).
  const snapLatest = useRef(0);
  useEffect(() => {
    if (!url || !device || !snapshotsEnabled) { setSnap(snapshotsEnabled ? undefined : null); return; }
    const id = ++snapLatest.current;
    setSnap(undefined);
    hmApi.snapshot(projectKey, url, device)
      .then((s) => { if (id === snapLatest.current) setSnap(s ?? null); })
      .catch(() => { if (id === snapLatest.current) setSnap(null); }); // can't load it: fall back to the live page
  }, [projectKey, url, device, snapshotsEnabled, nonce]);

  const refresh = () => { loadPages(); setNonce((n) => n + 1); if (testId) onTestsChanged(); };

  if (!ready) return <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  const mis = data?.misclicks;
  const sample = !participant && data && data.visitors > 0
    ? data.visitors < 5
      ? { title: "Very few visitors", text: "With fewer than 5 visitors, treat what you see as individual stories, not patterns." }
      : data.visitors < 20
        ? { title: "Early read", text: "Fewer than 20 visitors so far. Percentages will move as more people visit." }
        : null
    : null;

  let body;
  if (pagesError) {
    body = (
      <Alert variant="destructive">
        <AlertTitle>Couldn't load your heatmaps</AlertTitle>
        <AlertDescription>Refresh the page, or <button className="underline" onClick={() => { setPagesError(false); loadPages(); }}>try again</button>.</AlertDescription>
      </Alert>
    );
  } else if (!pages) {
    body = <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  } else if (!pages.length) {
    body = (
      <Card><CardContent className="space-y-1 p-8 text-center text-sm text-muted-foreground">
        {testId ? (
          <>
            <p className="font-medium text-foreground">No visits from this selection yet</p>
            <p>Once participants open the test link and start the task, their heatmap appears here.</p>
          </>
        ) : (
          <>
            <p className="font-medium text-foreground">Waiting for the first visit…</p>
            <p>Add the tracking code to your site (<strong>Get tracking code</strong>), publish it, then open it in another tab.</p>
          </>
        )}
      </CardContent></Card>
    );
  } else {
    body = (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={url} onValueChange={(v) => update({ page: v, device: null })}>
            <SelectTrigger aria-label="Page" className="w-80"><SelectValue /></SelectTrigger>
            <SelectContent>
              {pageList.map((u) => <SelectItem key={u} value={u}><span className="font-medium">{pathOf(u)}</span> <span className="text-muted-foreground">{hostOf(u)}</span></SelectItem>)}
            </SelectContent>
          </Select>
          <Tabs value={device} onValueChange={(v) => update({ device: v })}>
            <TabsList aria-label="Device">
              {DEVICES.map((d) => <TabsTrigger key={d} value={d} disabled={!byDevice.has(d)} className="capitalize">{d}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Visitors" value={data ? data.visitors.toLocaleString() : null} />
          <Stat label="Clicks" value={data ? data.clicks.toLocaleString() : null} />
          <Stat label="Misclick rate" value={data ? pct(mis.dead, mis.total) : null} hint="Clicks that weren't on a link or button" />
          <Stat label="Rage clicks" value={data ? data.rage.bursts.toLocaleString() : null}
            hint={data ? `${data.rage.visitors} visitor${data.rage.visitors === 1 ? "" : "s"}` : undefined} />
        </div>

        {sample && <Alert><AlertTitle>{sample.title}</AlertTitle><AlertDescription>{sample.text}</AlertDescription></Alert>}
        {dataError && (
          <Alert variant="destructive">
            <AlertTitle>Couldn't load this heatmap</AlertTitle>
            <AlertDescription><button className="underline" onClick={() => setNonce((n) => n + 1)}>Try again</button></AlertDescription>
          </Alert>
        )}

        {url && device && <HeatmapStage url={url} device={device} data={data} snapshot={snap} />}
        {snap && (
          <p className="text-xs text-muted-foreground">
            Showing the page as it looked on {new Date(snap.takenAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Blue = fewer clicks, red = more. Red circles mark rage clicks (3 fast clicks in one spot).
          {snap ? "" : snapshotsEnabled
            ? " Page snapshots are on: one is saved the next time someone visits this page at this screen size. Until then the live page is shown, and it is blank if the site doesn't allow being embedded."
            : " If the page behind the heat is blank, the site doesn't allow being shown inside another page. Turn on page snapshots in Get tracking code to keep a copy of each page."}
        </p>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {tests.length > 0 && (
          <>
            <Select value={testId || ALL} onValueChange={(v) => update({ test: v === ALL ? null : v, participant: null, page: null, device: null })}>
              <SelectTrigger aria-label="Show" className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All visits</SelectItem>
                {tests.map((t) => <SelectItem key={t.id} value={t.id}>Test: {t.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {testId && participants.length > 0 && (
              <Select value={participant || ALL} onValueChange={(v) => update({ participant: v === ALL ? null : v, page: null, device: null })}>
                <SelectTrigger aria-label="Participant" className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All participants</SelectItem>
                  {participants.map((p) => <SelectItem key={p.label} value={p.label}>{p.outcome ? `${p.label} · ${OUTCOME[p.outcome]}` : p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {isManager && testId && participant && (
              <Button variant="ghost" size="sm" onClick={() => setConfirmParticipant(true)}><Trash2 className="mr-1 h-4 w-4" />Delete {participant}'s data</Button>
            )}
          </>
        )}
        <Button variant="ghost" size="sm" onClick={refresh}><RefreshCw className="mr-1 h-4 w-4" />Refresh</Button>
      </div>

      {testId && <ResultsCard testId={testId} reload={nonce} />}
      {testId && <ComponentsCard testId={testId} participant={participant || undefined} total={participants.length} reload={nonce} />}
      {body}

      <ConfirmDelete open={confirmParticipant} onOpenChange={setConfirmParticipant}
        title={`Delete ${participant}'s data?`}
        description={`This removes ${participant}'s recorded clicks, page visits and result from "${test?.name ?? "this test"}". It can't be undone.`}
        confirmLabel="Delete"
        onConfirm={async () => {
          try { await hmApi.deleteParticipant(testId, participant); toast.success(`${participant}'s data was deleted`); }
          catch { toast.error("Couldn't delete that participant's data"); return; }
          update({ participant: null, page: null, device: null }); setNonce((n) => n + 1); onTestsChanged();
        }} />
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | null; hint?: string }) {
  return (
    <Card><CardContent className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold">{value ?? <span className="text-muted-foreground">…</span>}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </CardContent></Card>
  );
}
