// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDuration, hmApi, type TaskResult, type TestResults } from "@/heatmap/api";

const RESULT: Record<TaskResult, { label: string; className: string }> = {
  direct: { label: "Direct success", className: "bg-green-100 text-green-800 border-green-200" },
  indirect: { label: "Indirect success", className: "bg-blue-100 text-blue-800 border-blue-200" },
  failed: { label: "Failed", className: "bg-red-100 text-red-800 border-red-200" },
  incomplete: { label: "Still going or left", className: "bg-amber-100 text-amber-800 border-amber-200" },
};

/** Task results for one test: did participants get there, how long it took, and which pages took the time. */
export function ResultsCard({ testId, reload }: { testId: string; reload: number }) {
  const [data, setData] = useState<TestResults | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setData(null); setFailed(false);
    hmApi.testResults(testId).then((d) => live && setData(d)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [testId, reload]);

  if (failed) return <Card><CardContent className="p-4 text-sm text-red-700">Couldn't load the task results. Try Refresh.</CardContent></Card>;
  if (!data) return <Skeleton className="h-48" aria-busy="true" />;
  if (data.participants.length === 0) return null;

  const { summary: s, goal: page, goalComponent: comp } = data;
  const goal = page || comp; // either one is a way to succeed
  const hasRoute = data.expected.length > 0;
  const rate = s.attempted > 0 ? `${Math.round((s.succeeded / s.attempted) * 100)}%` : "–";
  const hint = goal
    ? hasRoute ? `${s.direct} direct, ${s.indirect} indirect, ${s.failed} failed` : `${s.succeeded} succeeded, ${s.failed} didn't`
    : `${s.succeeded} of ${s.attempted} said they finished. Add a success page or component to measure it.`;
  const waiting = data.participants.length - s.attempted;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Task results</CardTitle>
        <CardDescription>
          {goal
            ? <>Success means {page && <>reaching <span className="font-mono">{page}</span></>}{page && comp && " or "}{comp && <>clicking <span className="font-mono">{comp}</span></>}{hasRoute ? ". Direct means they only visited the expected route." : "."}</>
            : "This test has no success page or component, so success is whether the participant said they finished."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-3">
          <Figure label={goal ? "Success rate" : "Said they finished"} value={rate} hint={hint} />
          <Figure label={goal ? "Median time to succeed" : "Median time to finish"} value={formatDuration(s.medianMs)} hint="From the first page they saw" />
          <Figure label="Participants" value={String(data.participants.length)} hint={waiting > 0 ? `${waiting} still going or left without ending` : "All have ended the task"} />
        </div>

        <h3 className="mt-6 text-sm font-semibold">By participant</h3>
        <Table className="mt-2">
          <TableHeader><TableRow><TableHead>Participant</TableHead><TableHead>Result</TableHead><TableHead>Time</TableHead><TableHead>Pages visited</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.participants.map((p) => (
              <TableRow key={p.label}>
                <TableCell className="font-medium">{p.label}</TableCell>
                <TableCell>
                  {p.result
                    ? <Badge variant="outline" className={RESULT[p.result].className}>{hasRoute || p.result === "failed" || p.result === "incomplete" ? RESULT[p.result].label : "Success"}</Badge>
                    : p.outcome
                      ? <Badge variant="outline" className={p.outcome === "done" ? RESULT.direct.className : RESULT.failed.className}>{p.outcome === "done" ? "Said finished" : "Gave up"}</Badge>
                      : <Badge variant="outline" className={RESULT.incomplete.className}>Still going or left</Badge>}
                </TableCell>
                <TableCell>{formatDuration(p.timeMs)}</TableCell>
                <TableCell>{p.pages || "–"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {data.pages.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-semibold">Time on each page</h3>
            <Table className="mt-2">
              <TableHeader><TableRow><TableHead>Page</TableHead><TableHead>Participants</TableHead><TableHead>Median time on page</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.pages.map((p) => (
                  <TableRow key={p.path}><TableCell className="font-mono text-sm">{p.path}</TableCell><TableCell>{p.visitors}</TableCell><TableCell>{formatDuration(p.medianMs)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-md border p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}
