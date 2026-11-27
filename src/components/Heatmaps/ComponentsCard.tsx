// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hmApi, type TestComponents } from "@/heatmap/api";

/** The buttons, links and fields participants actually used in one test. Limited to one participant when one is chosen. */
export function ComponentsCard({ testId, participant, total, reload }: { testId: string; participant?: string; total: number; reload: number }) {
  const [data, setData] = useState<TestComponents | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setData(null); setFailed(false);
    hmApi.testComponents(testId, participant).then((d) => live && setData(d)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [testId, participant, reload]);

  if (failed) return <Card><CardContent className="p-4 text-sm text-red-700">Couldn't load the components. Try Refresh.</CardContent></Card>;
  if (!data) return <Skeleton className="h-40" aria-busy="true" />;
  if (data.components.length === 0) return null;

  const of = participant ? 1 : total || data.participants;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Components used</CardTitle>
        <CardDescription>
          Buttons, links and fields {participant ? `${participant} clicked` : "participants clicked"}, on each page. Name them in your prototype with
          {" "}<span className="font-mono">data-hm-label</span> (or <span className="font-mono">aria-label</span>); unnamed ones show their kind and position in the page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Component</TableHead><TableHead>Page</TableHead>{!participant && <TableHead>Participants</TableHead>}<TableHead>Clicks</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {data.components.map((c, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="font-medium">{c.name ?? <span className="text-muted-foreground">Unnamed {c.kind}</span>}</div>
                  <div className="text-xs text-muted-foreground">{c.kind}{c.selector && <> · <span className="font-mono">{c.selector}</span></>}</div>
                </TableCell>
                <TableCell className="font-mono text-sm">{c.page}</TableCell>
                {!participant && <TableCell>{c.participants} of {of}</TableCell>}
                <TableCell>{c.clicks}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
